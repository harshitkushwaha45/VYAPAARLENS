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

const router = Router();
router.use(requireAuth, requireBusinessContext);

export type ComputedSegment =
  | 'NEW'
  | 'REGULAR'
  | 'HIGH_VALUE'
  | 'INACTIVE'
  | 'RETURNING'
  | 'PROSPECT';

export function classifyCustomerSegment(c: {
  orderCount: number;
  totalSpend: number;
  lastPurchaseAt: Date | null;
}): ComputedSegment {
  if (c.orderCount === 0 || !c.lastPurchaseAt) return 'PROSPECT';
  const daysSince = Math.floor((Date.now() - c.lastPurchaseAt.getTime()) / (24 * 60 * 60 * 1000));
  if (daysSince > 90) return 'INACTIVE';
  if (c.totalSpend >= 5000 || c.orderCount >= 4) return 'HIGH_VALUE';
  if (c.orderCount >= 2 && daysSince <= 45) return 'REGULAR';
  if (c.orderCount >= 2) return 'RETURNING';
  return 'NEW';
}

router.get(
  '/customers',
  requirePermission('customers:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const segmentFilter = typeof req.query.segment === 'string' ? req.query.segment : '';

    const customers = await prisma.customer.findMany({
      where: {
        businessId,
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { mobile: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        consents: true,
      },
      orderBy: [{ lastPurchaseAt: 'desc' }, { createdAt: 'desc' }],
    });

    const formatted = customers
      .map((c) => {
        const totalSpend = Number(c.totalSpend);
        const segment = classifyCustomerSegment({
          orderCount: c.orderCount,
          totalSpend,
          lastPurchaseAt: c.lastPurchaseAt,
        });
        const whatsappConsent = c.consents.find((x) => x.channel === 'WHATSAPP')?.status ?? 'PENDING';
        const emailConsent = c.consents.find((x) => x.channel === 'EMAIL')?.status ?? 'PENDING';

        return {
          ...c,
          totalSpend,
          segment,
          whatsappConsent,
          emailConsent,
        };
      })
      .filter((c) => (segmentFilter ? c.segment === segmentFilter : true));

    res.json({ success: true, data: formatted });
  })
);

const createCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  mobile: z.string().trim().regex(/^[0-9+\-\s]{8,16}$/),
  email: z.string().trim().email().optional().or(z.literal('')),
  city: z.string().trim().max(80).optional(),
  preferredCategories: z.array(z.string()).default([]),
  whatsappConsent: z.enum(['OPTED_IN', 'OPTED_OUT', 'PENDING']).default('PENDING'),
  emailConsent: z.enum(['OPTED_IN', 'OPTED_OUT', 'PENDING']).default('PENDING'),
  consentSource: z.string().default('MANUAL'),
  notes: z.string().max(400).optional(),
});

router.post(
  '/customers',
  requirePermission('customers:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = createCustomerSchema.parse(req.body);

    const customer = await prisma.$transaction(async (tx) => {
      const created = await tx.customer.create({
        data: {
          businessId,
          name: input.name,
          mobile: input.mobile.replace(/\s+/g, ''),
          email: input.email || null,
          city: input.city || null,
          preferredCategories: input.preferredCategories,
          notes: input.notes || null,
          isOptedOut: input.whatsappConsent === 'OPTED_OUT' && input.emailConsent === 'OPTED_OUT',
        },
      });

      await tx.customerConsent.createMany({
        data: [
          {
            businessId,
            customerId: created.id,
            channel: 'WHATSAPP',
            status: input.whatsappConsent,
            source: input.consentSource,
            consentedAt: input.whatsappConsent === 'OPTED_IN' ? new Date() : null,
            revokedAt: input.whatsappConsent === 'OPTED_OUT' ? new Date() : null,
            recordedByUserId: req.auth!.userId,
          },
          {
            businessId,
            customerId: created.id,
            channel: 'EMAIL',
            status: input.emailConsent,
            source: input.consentSource,
            consentedAt: input.emailConsent === 'OPTED_IN' ? new Date() : null,
            revokedAt: input.emailConsent === 'OPTED_OUT' ? new Date() : null,
            recordedByUserId: req.auth!.userId,
          },
        ],
      });

      return created;
    });

    res.status(201).json({ success: true, data: customer });
  })
);

router.post(
  '/customers/:id/consent',
  requirePermission('customers:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { id } = req.params;
    const input = z
      .object({
        channel: z.enum(['WHATSAPP', 'EMAIL', 'SMS']),
        status: z.enum(['OPTED_IN', 'OPTED_OUT', 'PENDING']),
        source: z.string().default('MANUAL'),
      })
      .parse(req.body);

    const customer = await prisma.customer.findFirst({ where: { id, businessId, deletedAt: null } });
    if (!customer) throw new AppError(404, 'Customer not found.', 'NOT_FOUND');

    const consent = await prisma.customerConsent.upsert({
      where: {
        businessId_customerId_channel: {
          businessId,
          customerId: id,
          channel: input.channel,
        },
      },
      update: {
        status: input.status,
        source: input.source,
        consentedAt: input.status === 'OPTED_IN' ? new Date() : undefined,
        revokedAt: input.status === 'OPTED_OUT' ? new Date() : null,
        recordedByUserId: req.auth!.userId,
      },
      create: {
        businessId,
        customerId: id,
        channel: input.channel,
        status: input.status,
        source: input.source,
        consentedAt: input.status === 'OPTED_IN' ? new Date() : null,
        revokedAt: input.status === 'OPTED_OUT' ? new Date() : null,
        recordedByUserId: req.auth!.userId,
      },
    });

    if (input.status === 'OPTED_OUT') {
      await prisma.customer.update({
        where: { id },
        data: { isOptedOut: true },
      });
    } else if (input.status === 'OPTED_IN') {
      await prisma.customer.update({
        where: { id },
        data: { isOptedOut: false },
      });
    }

    res.json({ success: true, data: consent });
  })
);

router.get(
  '/customers/:id/export',
  requirePermission('customers:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const customer = await prisma.customer.findFirst({
      where: { id: req.params.id, businessId, deletedAt: null },
      include: {
        consents: true,
        sales: {
          select: { invoiceNumber: true, soldAt: true, totalAmount: true, paymentMethod: true },
        },
      },
    });
    if (!customer) throw new AppError(404, 'Customer not found.', 'NOT_FOUND');
    res.json({ success: true, data: customer });
  })
);

router.delete(
  '/customers/:id',
  requirePermission('customers:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { id } = req.params;
    const customer = await prisma.customer.findFirst({ where: { id, businessId, deletedAt: null } });
    if (!customer) throw new AppError(404, 'Customer not found.', 'NOT_FOUND');

    // DPDP-safe anonymisation preserves invoice totals while erasing PII
    await prisma.$transaction([
      prisma.customer.update({
        where: { id },
        data: {
          name: 'Anonymized Customer',
          mobile: `DEL-${id.slice(-8)}`,
          email: null,
          notes: null,
          isOptedOut: true,
          deletedAt: new Date(),
        },
      }),
      prisma.customerConsent.updateMany({
        where: { customerId: id, businessId },
        data: { status: 'OPTED_OUT', revokedAt: new Date() },
      }),
    ]);

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'CUSTOMER_DATA_ANONYMIZED',
      entityType: 'Customer',
      entityId: id,
      req,
    });

    res.json({ success: true, data: { message: 'Customer PII erased and opted out per DPDP workflow.' } });
  })
);

export default router;
