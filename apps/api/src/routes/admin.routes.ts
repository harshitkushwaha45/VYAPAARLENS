import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from '../lib/audit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requirePlatformAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requirePlatformAdmin);

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [
      totalBusinesses,
      demoBusinesses,
      activeBusinesses,
      totalUsers,
      totalLeads,
      newLeads,
      openTickets,
      activeSubscriptions,
    ] = await Promise.all([
      prisma.business.count(),
      prisma.business.count({ where: { isDemo: true } }),
      prisma.business.count({ where: { status: 'ACTIVE' } }),
      prisma.user.count(),
      prisma.lead.count(),
      prisma.lead.count({ where: { status: 'NEW' } }),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.subscription.findMany({
        where: { status: { in: ['ACTIVE', 'TRIAL'] } },
        select: { priceInr: true, status: true },
      }),
    ]);

    const monthlyRecurringInr = activeSubscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((sum, s) => sum + Number(s.priceInr), 0);

    res.json({
      success: true,
      data: {
        totalBusinesses,
        realBusinesses: totalBusinesses - demoBusinesses,
        demoBusinesses,
        activeBusinesses,
        totalUsers,
        totalLeads,
        newLeads,
        openTickets,
        monthlyRecurringInr,
      },
    });
  })
);

router.get(
  '/businesses',
  asyncHandler(async (_req, res) => {
    const businesses = await prisma.business.findMany({
      include: {
        _count: {
          select: { stores: true, products: true, sales: true, memberships: true },
        },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: businesses.map((b) => ({
        ...b,
        marginFloorPercent: Number(b.marginFloorPercent),
        latestSubscription: b.subscriptions[0]
          ? { ...b.subscriptions[0], priceInr: Number(b.subscriptions[0].priceInr) }
          : null,
      })),
    });
  })
);

router.patch(
  '/businesses/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { status } = z
      .object({ status: z.enum(['ACTIVE', 'ONBOARDING', 'SUSPENDED', 'DEACTIVATED']) })
      .parse(req.body);

    const existing = await prisma.business.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Business not found.', 'NOT_FOUND');

    const updated = await prisma.business.update({
      where: { id },
      data: { status },
    });

    await recordAuditLog({
      businessId: id,
      userId: req.auth!.userId,
      action: 'ADMIN_BUSINESS_STATUS_UPDATED',
      entityType: 'Business',
      entityId: id,
      metadata: { previousStatus: existing.status, newStatus: status },
      req,
    });

    res.json({ success: true, data: updated });
  })
);

router.patch(
  '/businesses/:id/subscription',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const input = z
      .object({
        planCode: z.string().trim().min(2).max(40),
        planName: z.string().trim().min(2).max(80),
        status: z.enum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'SUSPENDED']),
        priceInr: z.coerce.number().min(0),
        maxStores: z.coerce.number().int().min(1).max(500),
        maxUsers: z.coerce.number().int().min(1).max(1000),
      })
      .parse(req.body);

    const latest = await prisma.subscription.findFirst({
      where: { businessId: id },
      orderBy: { createdAt: 'desc' },
    });

    const sub = latest
      ? await prisma.subscription.update({
          where: { id: latest.id },
          data: input,
        })
      : await prisma.subscription.create({
          data: { businessId: id, ...input },
        });

    await recordAuditLog({
      businessId: id,
      userId: req.auth!.userId,
      action: 'ADMIN_SUBSCRIPTION_UPDATED',
      entityType: 'Subscription',
      entityId: sub.id,
      metadata: input as Record<string, unknown>,
      req,
    });

    res.json({ success: true, data: { ...sub, priceInr: Number(sub.priceInr) } });
  })
);

router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isPlatformAdmin: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        memberships: {
          select: {
            roleCode: true,
            business: { select: { id: true, name: true, isDemo: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: users });
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
    if (id === req.auth!.userId && !isActive) {
      throw new AppError(400, 'Platform Admin cannot deactivate their own account.', 'SELF_LOCKOUT');
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, email: true, isActive: true },
    });

    await recordAuditLog({
      userId: req.auth!.userId,
      action: 'ADMIN_USER_STATUS_UPDATED',
      entityType: 'User',
      entityId: id,
      metadata: { isActive },
      req,
    });

    res.json({ success: true, data: updated });
  })
);

router.get(
  '/leads',
  asyncHandler(async (_req, res) => {
    const leads = await prisma.lead.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: leads });
  })
);

router.patch(
  '/leads/:id',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const input = z
      .object({
        status: z.enum(['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'CONVERTED', 'CLOSED']).optional(),
        internalNotes: z.string().trim().max(2000).optional(),
      })
      .parse(req.body);

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...input,
        assignedToUserId: req.auth!.userId,
      },
    });
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/support-tickets',
  asyncHandler(async (_req, res) => {
    const tickets = await prisma.supportTicket.findMany({
      include: {
        business: { select: { id: true, name: true, city: true } },
        user: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: tickets });
  })
);

router.patch(
  '/support-tickets/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const input = z
      .object({
        status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
        resolution: z.string().trim().max(2000).optional(),
      })
      .parse(req.body);

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: input,
    });
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: settings });
  })
);

router.put(
  '/settings/:key',
  asyncHandler(async (req, res) => {
    const { key } = req.params;
    const { valueJson, description } = z
      .object({
        valueJson: z.unknown(),
        description: z.string().optional(),
      })
      .parse(req.body);

    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { valueJson: valueJson as object, ...(description ? { description } : {}) },
      create: { key, valueJson: valueJson as object, description },
    });
    res.json({ success: true, data: setting });
  })
);

export default router;
