import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { BUSINESS_CATEGORIES } from '@vyapaarlens/shared';
import { env } from '../config/env.js';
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

router.get(
  '/',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;

    const [business, subscription, counts] = await Promise.all([
      prisma.business.findUniqueOrThrow({
        where: { id: businessId },
        include: {
          stores: { orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }] },
        },
      }),
      prisma.subscription.findFirst({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
      }),
      Promise.all([
        prisma.store.count({ where: { businessId } }),
        prisma.product.count({ where: { businessId } }),
        prisma.inventory.count({ where: { businessId } }),
        prisma.sale.count({ where: { businessId } }),
        prisma.customer.count({ where: { businessId, deletedAt: null } }),
      ]),
    ]);

    const [storesCount, productsCount, inventoryCount, salesCount, customersCount] = counts;

    res.json({
      success: true,
      data: {
        business: {
          ...business,
          marginFloorPercent: Number(business.marginFloorPercent),
        },
        subscription: subscription
          ? { ...subscription, priceInr: Number(subscription.priceInr) }
          : null,
        readiness: {
          hasStores: storesCount > 0,
          hasProducts: productsCount > 0,
          hasInventory: inventoryCount > 0,
          hasSales: salesCount > 0,
          hasCustomers: customersCount > 0,
          counts: {
            stores: storesCount,
            products: productsCount,
            inventoryRecords: inventoryCount,
            sales: salesCount,
            customers: customersCount,
          },
        },
      },
    });
  })
);

const updateBusinessSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  category: z.enum(BUSINESS_CATEGORIES).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).optional(),
  gstin: z.string().trim().max(25).optional(),
  whatsappNumber: z.string().trim().max(20).optional(),
  tagline: z.string().trim().max(200).optional(),
  storefrontEnabled: z.boolean().optional(),
  marginFloorPercent: z.coerce.number().min(0).max(80).optional(),
  slowMovingDays: z.coerce.number().int().min(7).max(365).optional(),
  deadStockDays: z.coerce.number().int().min(15).max(730).optional(),
  onboardingStep: z.coerce.number().int().min(1).max(7).optional(),
  onboardingCompleted: z.boolean().optional(),
});

router.patch(
  '/',
  requirePermission('business:manage'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const data = updateBusinessSchema.parse(req.body);

    const updated = await prisma.business.update({
      where: { id: businessId },
      data: {
        ...data,
        ...(data.onboardingCompleted ? { status: 'ACTIVE', onboardingStep: 7 } : {}),
      },
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'BUSINESS_UPDATED',
      entityType: 'Business',
      entityId: businessId,
      metadata: data as Record<string, unknown>,
      req,
    });

    res.json({
      success: true,
      data: {
        ...updated,
        marginFloorPercent: Number(updated.marginFloorPercent),
      },
    });
  })
);

// --- Stores ---
router.get(
  '/stores',
  requirePermission('stores:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const stores = await prisma.store.findMany({
      where: { businessId: req.auth!.businessId! },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
    res.json({ success: true, data: stores });
  })
);

const createStoreSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(30).toUpperCase(),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(250).optional(),
  phone: z.string().trim().max(20).optional(),
  managerName: z.string().trim().max(100).optional(),
  isPrimary: z.boolean().optional(),
});

router.post(
  '/stores',
  requirePermission('stores:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = createStoreSchema.parse(req.body);

    const [sub, currentCount] = await Promise.all([
      prisma.subscription.findFirst({ where: { businessId }, orderBy: { createdAt: 'desc' } }),
      prisma.store.count({ where: { businessId } }),
    ]);

    if (sub && currentCount >= sub.maxStores) {
      throw new AppError(
        403,
        `Your current plan (${sub.planName}) allows up to ${sub.maxStores} store(s). Contact VyapaarLens to upgrade.`,
        'PLAN_STORE_LIMIT'
      );
    }

    const store = await prisma.$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.store.updateMany({
          where: { businessId },
          data: { isPrimary: false },
        });
      }
      const created = await tx.store.create({
        data: {
          businessId,
          name: input.name,
          code: input.code,
          city: input.city,
          address: input.address,
          phone: input.phone,
          managerName: input.managerName,
          isPrimary: input.isPrimary ?? currentCount === 0,
        },
      });
      if (currentCount === 0) {
        await tx.business.update({
          where: { id: businessId },
          data: { onboardingStep: { set: 3 } },
        });
      }
      return created;
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'STORE_CREATED',
      entityType: 'Store',
      entityId: store.id,
      metadata: { code: store.code, city: store.city },
      req,
    });

    res.status(201).json({ success: true, data: store });
  })
);

router.patch(
  '/stores/:storeId',
  requirePermission('stores:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { storeId } = req.params;
    const input = createStoreSchema.partial().extend({ isActive: z.boolean().optional() }).parse(req.body);

    const existing = await prisma.store.findFirst({ where: { id: storeId, businessId } });
    if (!existing) {
      throw new AppError(404, 'Store not found in this business.', 'NOT_FOUND');
    }

    const updated = await prisma.store.update({
      where: { id: storeId },
      data: input,
    });
    res.json({ success: true, data: updated });
  })
);

// --- Team & Role Management ---
router.get(
  '/team',
  requirePermission('team:manage'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const memberships = await prisma.businessMembership.findMany({
      where: { businessId: req.auth!.businessId! },
      include: {
        user: {
          select: { id: true, fullName: true, email: true, mobile: true, isActive: true, lastLoginAt: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ success: true, data: memberships });
  })
);

const addTeamSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  mobile: z.string().trim().max(20).optional(),
  password: z.string().min(8).max(100),
  roleCode: z.enum(['BUSINESS_OWNER', 'STORE_MANAGER', 'STAFF_MEMBER', 'READ_ONLY_ANALYST']),
});

router.post(
  '/team',
  requirePermission('team:manage'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = addTeamSchema.parse(req.body);
    const email = input.email.toLowerCase();

    const role = await prisma.role.findUniqueOrThrow({ where: { code: input.roleCode } });

    const existingUser = await prisma.user.findUnique({ where: { email } });
    let userId = existingUser?.id;

    if (!existingUser) {
      const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
      const createdUser = await prisma.user.create({
        data: {
          fullName: input.fullName,
          email,
          mobile: input.mobile,
          passwordHash,
          isActive: true,
        },
      });
      userId = createdUser.id;
    }

    const existingMembership = await prisma.businessMembership.findUnique({
      where: { businessId_userId: { businessId, userId: userId! } },
    });
    if (existingMembership) {
      throw new AppError(409, 'This user is already part of your business team.', 'MEMBER_EXISTS');
    }

    const membership = await prisma.businessMembership.create({
      data: {
        businessId,
        userId: userId!,
        roleId: role.id,
        roleCode: input.roleCode,
        acceptedAt: new Date(),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true, isActive: true } },
      },
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'TEAM_MEMBER_ADDED',
      entityType: 'BusinessMembership',
      entityId: membership.id,
      metadata: { roleCode: input.roleCode, email },
      req,
    });

    res.status(201).json({ success: true, data: membership });
  })
);

router.patch(
  '/team/:membershipId',
  requirePermission('team:manage'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { membershipId } = req.params;
    const input = z
      .object({
        roleCode: z
          .enum(['BUSINESS_OWNER', 'STORE_MANAGER', 'STAFF_MEMBER', 'READ_ONLY_ANALYST'])
          .optional(),
        isActive: z.boolean().optional(),
      })
      .parse(req.body);

    const existing = await prisma.businessMembership.findFirst({
      where: { id: membershipId, businessId },
    });
    if (!existing) {
      throw new AppError(404, 'Team membership not found.', 'NOT_FOUND');
    }

    if (
      existing.roleCode === 'BUSINESS_OWNER' &&
      ((input.roleCode && input.roleCode !== 'BUSINESS_OWNER') || input.isActive === false)
    ) {
      const ownerCount = await prisma.businessMembership.count({
        where: { businessId, roleCode: 'BUSINESS_OWNER', isActive: true },
      });
      if (ownerCount <= 1) {
        throw new AppError(
          400,
          'Cannot demote or deactivate the sole active Business Owner.',
          'LAST_OWNER_REQUIRED'
        );
      }
    }

    let roleId = existing.roleId;
    if (input.roleCode) {
      const role = await prisma.role.findUniqueOrThrow({ where: { code: input.roleCode } });
      roleId = role.id;
    }

    const updated = await prisma.businessMembership.update({
      where: { id: membershipId },
      data: {
        ...(input.roleCode ? { roleCode: input.roleCode, roleId } : {}),
        ...(typeof input.isActive === 'boolean' ? { isActive: input.isActive } : {}),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true, isActive: true } },
      },
    });

    res.json({ success: true, data: updated });
  })
);

// --- Support Tickets ---
router.get(
  '/support-tickets',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const tickets = await prisma.supportTicket.findMany({
      where: { businessId: req.auth!.businessId! },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: tickets });
  })
);

router.post(
  '/support-tickets',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const input = z
      .object({
        subject: z.string().trim().min(3).max(160),
        message: z.string().trim().min(5).max(2000),
        priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
      })
      .parse(req.body);

    const ticket = await prisma.supportTicket.create({
      data: {
        businessId: req.auth!.businessId!,
        userId: req.auth!.userId,
        subject: input.subject,
        message: input.message,
        priority: input.priority,
      },
    });
    res.status(201).json({ success: true, data: ticket });
  })
);

export default router;
