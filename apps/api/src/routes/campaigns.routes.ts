import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from '../lib/audit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requireBusinessContext,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { classifyCustomerSegment } from './crm.routes.js';
import { sendWhatsAppMessage } from '../services/messaging/whatsappAdapter.js';
import { sendEmailMessage } from '../services/messaging/emailAdapter.js';
import { getIntegrationStatus } from '../config/env.js';

const router = Router();
router.use(requireAuth, requireBusinessContext);

router.get(
  '/templates',
  requirePermission('campaigns:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const templates = await prisma.campaignTemplate.findMany({
      where: {
        OR: [{ businessId: null }, { businessId: req.auth!.businessId! }],
      },
      orderBy: { isSystem: 'desc' },
    });
    res.json({ success: true, data: templates });
  })
);

router.get(
  '/',
  requirePermission('campaigns:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const [campaigns, automations] = await Promise.all([
      prisma.campaign.findMany({
        where: { businessId: req.auth!.businessId! },
        include: { template: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.automation.findMany({
        where: { businessId: req.auth!.businessId! },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data: {
        messagingStatus: {
          whatsapp: getIntegrationStatus().whatsapp,
          email: getIntegrationStatus().email,
        },
        campaigns,
        automations,
      },
    });
  })
);

async function resolveSegmentRecipients(
  businessId: string,
  segment: string,
  channel: 'WHATSAPP' | 'EMAIL',
  categoryFilter?: string
) {
  const customers = await prisma.customer.findMany({
    where: { businessId, deletedAt: null },
    include: { consents: true },
  });

  const matching = customers.filter((c) => {
    const computed = classifyCustomerSegment({
      orderCount: c.orderCount,
      totalSpend: Number(c.totalSpend),
      lastPurchaseAt: c.lastPurchaseAt,
    });
    if (segment === 'ALL_OPTED_IN') return true;
    if (segment === 'CATEGORY_SPECIFIC' && categoryFilter) {
      return c.preferredCategories.some((cat) =>
        cat.toLowerCase().includes(categoryFilter.toLowerCase())
      );
    }
    return computed === segment;
  });

  const consented = matching.filter((c) => {
    if (c.isOptedOut) return false;
    const rec = c.consents.find((con) => con.channel === channel);
    if (!rec || rec.status !== 'OPTED_IN') return false;
    if (channel === 'EMAIL' && !c.email) return false;
    return true;
  });

  return { targetCount: matching.length, consented };
}

const createCampaignSchema = z.object({
  name: z.string().trim().min(2).max(150),
  templateId: z.string().optional(),
  channel: z.enum(['WHATSAPP', 'EMAIL']),
  segment: z.enum([
    'ALL_OPTED_IN',
    'NEW',
    'REGULAR',
    'HIGH_VALUE',
    'INACTIVE',
    'RETURNING',
    'CATEGORY_SPECIFIC',
  ]),
  categoryFilter: z.string().optional(),
  subject: z.string().max(200).optional(),
  messagePreview: z.string().trim().min(5).max(2000),
});

router.post(
  '/',
  requirePermission('campaigns:draft'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = createCampaignSchema.parse(req.body);

    const { targetCount, consented } = await resolveSegmentRecipients(
      businessId,
      input.segment,
      input.channel,
      input.categoryFilter
    );

    const campaign = await prisma.campaign.create({
      data: {
        businessId,
        templateId: input.templateId || null,
        name: input.name,
        channel: input.channel,
        segment: input.segment,
        segmentFilterJson: input.categoryFilter ? { categoryFilter: input.categoryFilter } : undefined,
        subject: input.subject || null,
        messagePreview: input.messagePreview,
        status: 'PENDING_APPROVAL',
        targetCount,
        consentedCount: consented.length,
        createdByUserId: req.auth!.userId,
      },
    });

    res.status(201).json({ success: true, data: campaign });
  })
);

router.post(
  '/:id/approve',
  requirePermission('campaigns:approve'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const campaign = await prisma.campaign.findFirst({
      where: { id: req.params.id, businessId },
    });
    if (!campaign) throw new AppError(404, 'Campaign not found.', 'NOT_FOUND');

    const updated = await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        status: 'APPROVED',
        approvedByUserId: req.auth!.userId,
        approvedAt: new Date(),
      },
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'CAMPAIGN_APPROVED',
      entityType: 'Campaign',
      entityId: campaign.id,
      req,
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  '/:id/send',
  requirePermission('campaigns:approve'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const campaign = await prisma.campaign.findFirst({
      where: { id: req.params.id, businessId },
    });
    if (!campaign) throw new AppError(404, 'Campaign not found.', 'NOT_FOUND');
    if (campaign.status !== 'APPROVED') {
      throw new AppError(
        400,
        'Owner approval is strictly required before dispatching any campaign.',
        'APPROVAL_REQUIRED'
      );
    }

    const filterObj = (campaign.segmentFilterJson || {}) as { categoryFilter?: string };
    const { consented } = await resolveSegmentRecipients(
      businessId,
      campaign.segment,
      campaign.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP',
      filterObj.categoryFilter
    );

    if (consented.length === 0) {
      throw new AppError(
        400,
        'Zero opted-in consented customers match this segment. Promotional messages cannot be sent without consent.',
        'NO_CONSENTED_RECIPIENTS'
      );
    }

    let sentCount = 0;
    let failedCount = 0;
    let mode: 'SIMULATED' | 'LIVE' = 'SIMULATED';

    for (const customer of consented) {
      const personalized = campaign.messagePreview
        .replace(/\{\{customer_name\}\}/g, customer.name)
        .replace(/\{\{business_name\}\}/g, req.auth!.businessName || 'Our Store');

      if (campaign.channel === 'WHATSAPP') {
        const result = await sendWhatsAppMessage({
          toMobile: customer.mobile,
          message: personalized,
          businessName: req.auth!.businessName || 'VyapaarLens Retail',
        });
        mode = result.mode;
        if (result.delivered) sentCount += 1;
        else failedCount += 1;
      } else if (campaign.channel === 'EMAIL' && customer.email) {
        const result = await sendEmailMessage({
          to: customer.email,
          subject: campaign.subject || campaign.name,
          html: `<p>${personalized.replace(/\n/g, '<br/>')}</p>`,
          text: personalized,
        });
        mode = result.mode;
        if (result.delivered) sentCount += 1;
        else failedCount += 1;
      }
    }

    const updated = await prisma.campaign.update({
      where: { id: campaign.id },
      data: {
        status: mode === 'LIVE' ? 'SENT_LIVE' : 'SENT_SIMULATED',
        deliveryMode: mode,
        sentCount,
        failedCount,
        sentAt: new Date(),
      },
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'CAMPAIGN_DISPATCHED',
      entityType: 'Campaign',
      entityId: campaign.id,
      metadata: { mode, sentCount, failedCount },
      req,
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  '/automations',
  requirePermission('campaigns:approve'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const input = z
      .object({
        name: z.string().trim().min(2).max(120),
        triggerType: z.enum([
          'LOW_STOCK',
          'DEAD_STOCK_DETECTED',
          'INACTIVE_CUSTOMER',
          'NEW_ARRIVAL',
          'DAILY_SUMMARY',
          'N8N_WEBHOOK',
        ]),
        channel: z.enum(['WHATSAPP', 'EMAIL', 'N8N']),
        isActive: z.boolean().default(true),
      })
      .parse(req.body);

    const automation = await prisma.automation.create({
      data: {
        businessId: req.auth!.businessId!,
        ...input,
        lastStatus: 'CONFIGURED',
      },
    });
    res.status(201).json({ success: true, data: automation });
  })
);

export default router;
