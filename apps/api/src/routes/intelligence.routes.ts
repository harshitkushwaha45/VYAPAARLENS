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
import {
  computeInventoryIntelligence,
  generateDeadStockRecoveryPlan,
} from '../services/intelligence/inventoryIntelligence.js';

const router = Router();
router.use(requireAuth, requireBusinessContext);

router.get(
  '/overview',
  requirePermission('analytics:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const storeId = typeof req.query.storeId === 'string' && req.query.storeId ? req.query.storeId : undefined;
    const data = await computeInventoryIntelligence(req.auth!.businessId!, { storeId });
    res.json({ success: true, data });
  })
);

router.get(
  '/recommendations',
  requirePermission('analytics:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const recs = await prisma.deadStockRecommendation.findMany({
      where: { businessId: req.auth!.businessId! },
      include: {
        product: { select: { id: true, name: true, sku: true, sellingPrice: true, purchaseCost: true } },
        productVariant: { select: { id: true, sku: true, variantName: true, size: true, color: true } },
      },
      orderBy: [{ status: 'asc' }, { retailValue: 'desc' }],
    });

    res.json({
      success: true,
      data: recs.map((r) => ({
        ...r,
        costValue: r.costValue !== null ? Number(r.costValue) : null,
        retailValue: Number(r.retailValue),
        suggestedDiscountPct:
          r.suggestedDiscountPct !== null ? Number(r.suggestedDiscountPct) : null,
        suggestedPrice: r.suggestedPrice !== null ? Number(r.suggestedPrice) : null,
        marginFloorPct: Number(r.marginFloorPct),
        estimatedRecoveryMin: Number(r.estimatedRecoveryMin),
        estimatedRecoveryMax: Number(r.estimatedRecoveryMax),
      })),
    });
  })
);

router.post(
  '/recommendations/generate',
  requirePermission('analytics:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const generated = await generateDeadStockRecoveryPlan(req.auth!.businessId!);
    res.status(201).json({
      success: true,
      data: {
        generatedCount: generated.length,
        disclaimer:
          'Estimated recovery ranges are projections based on current stock and suggested pricing, not guaranteed outcomes. Selling prices are never changed automatically.',
      },
    });
  })
);

const decisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  ownerNotes: z.string().trim().max(500).optional(),
  confirmBelowMarginOverride: z.boolean().optional(),
  applyApprovedPrice: z.boolean().optional(),
});

router.post(
  '/recommendations/:id/decision',
  requirePermission('deadstock:approve'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { id } = req.params;
    const input = decisionSchema.parse(req.body);

    const existing = await prisma.deadStockRecommendation.findFirst({
      where: { id, businessId },
    });
    if (!existing) throw new AppError(404, 'Recommendation not found.', 'NOT_FOUND');

    if (
      input.decision === 'APPROVED' &&
      existing.belowMarginFloor &&
      !input.confirmBelowMarginOverride
    ) {
      throw new AppError(
        400,
        'This recommendation is below your configured margin floor. Explicit owner override confirmation is required.',
        'MARGIN_FLOOR_OVERRIDE_REQUIRED'
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextStatus: 'APPROVED' | 'REJECTED' | 'APPLIED' = input.decision;

      if (
        input.decision === 'APPROVED' &&
        input.applyApprovedPrice &&
        existing.suggestedPrice !== null &&
        existing.productVariantId
      ) {
        await tx.productVariant.update({
          where: { id: existing.productVariantId },
          data: { sellingPrice: existing.suggestedPrice },
        });
        nextStatus = 'APPLIED';
      }

      return tx.deadStockRecommendation.update({
        where: { id },
        data: {
          status: nextStatus,
          approvedByUserId: req.auth!.userId,
          approvedAt: new Date(),
          ownerNotes: input.ownerNotes || null,
        },
      });
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: `DEAD_STOCK_RECOMMENDATION_${updated.status}`,
      entityType: 'DeadStockRecommendation',
      entityId: id,
      metadata: input as unknown as Record<string, unknown>,
      req,
    });

    res.json({ success: true, data: updated });
  })
);

export default router;
