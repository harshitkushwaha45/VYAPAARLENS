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

router.get(
  '/',
  requirePermission('inventory:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const storeId = typeof req.query.storeId === 'string' ? req.query.storeId : '';
    const lowStockOnly = req.query.lowStockOnly === 'true';
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const rows = await prisma.inventory.findMany({
      where: {
        businessId,
        ...(storeId ? { storeId } : {}),
        ...(search
          ? {
              productVariant: {
                OR: [
                  { sku: { contains: search, mode: 'insensitive' } },
                  { variantName: { contains: search, mode: 'insensitive' } },
                  { product: { name: { contains: search, mode: 'insensitive' } } },
                ],
              },
            }
          : {}),
      },
      include: {
        store: { select: { id: true, name: true, code: true, city: true } },
        productVariant: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                purchaseCost: true,
                sellingPrice: true,
                category: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: [{ currentStock: 'asc' }, { updatedAt: 'desc' }],
    });

    const formatted = rows
      .filter((r) => (lowStockOnly ? r.currentStock <= r.reorderThreshold : true))
      .map((r) => {
        const unitCost =
          r.productVariant.purchaseCost !== null
            ? Number(r.productVariant.purchaseCost)
            : r.productVariant.product.purchaseCost !== null
              ? Number(r.productVariant.product.purchaseCost)
              : null;
        const unitPrice =
          r.productVariant.sellingPrice !== null
            ? Number(r.productVariant.sellingPrice)
            : Number(r.productVariant.product.sellingPrice);

        return {
          id: r.id,
          store: r.store,
          productVariantId: r.productVariantId,
          variantSku: r.productVariant.sku,
          variantName: r.productVariant.variantName,
          size: r.productVariant.size,
          color: r.productVariant.color,
          productId: r.productVariant.product.id,
          productName: r.productVariant.product.name,
          categoryName: r.productVariant.product.category?.name ?? null,
          openingStock: r.openingStock,
          currentStock: r.currentStock,
          reorderThreshold: r.reorderThreshold,
          isLowStock: r.currentStock <= r.reorderThreshold,
          unitCost,
          unitPrice,
          costValue: unitCost !== null ? unitCost * r.currentStock : null,
          retailValue: unitPrice * r.currentStock,
          lastReceivedAt: r.lastReceivedAt,
          lastSoldAt: r.lastSoldAt,
        };
      });

    const summary = formatted.reduce(
      (acc, r) => {
        acc.totalUnits += r.currentStock;
        acc.totalRetailValue += r.retailValue;
        if (r.costValue !== null) {
          acc.totalCostValue += r.costValue;
          acc.itemsWithCost += 1;
        }
        if (r.isLowStock) acc.lowStockCount += 1;
        return acc;
      },
      { totalUnits: 0, totalCostValue: 0, totalRetailValue: 0, itemsWithCost: 0, lowStockCount: 0 }
    );

    res.json({
      success: true,
      data: {
        summary: {
          ...summary,
          hasReliableCostData: summary.itemsWithCost > 0,
        },
        items: formatted,
      },
    });
  })
);

router.get(
  '/movements',
  requirePermission('inventory:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const storeId = typeof req.query.storeId === 'string' ? req.query.storeId : '';

    const movements = await prisma.inventoryMovement.findMany({
      where: { businessId, ...(storeId ? { storeId } : {}) },
      include: {
        store: { select: { id: true, name: true, code: true } },
        productVariant: {
          select: {
            id: true,
            sku: true,
            variantName: true,
            product: { select: { id: true, name: true } },
          },
        },
        user: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });

    res.json({ success: true, data: movements });
  })
);

const adjustStockSchema = z.object({
  storeId: z.string().min(1),
  productVariantId: z.string().min(1),
  reason: z.enum([
    'OPENING_STOCK',
    'STOCK_RECEIVED',
    'RETURN_IN',
    'DAMAGED',
    'ADJUSTMENT_ADD',
    'ADJUSTMENT_SUB',
  ]),
  quantity: z.coerce.number().int().positive(),
  reorderThreshold: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().max(300).optional(),
});

router.post(
  '/adjust',
  requirePermission('inventory:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = adjustStockSchema.parse(req.body);

    const isDeduction = input.reason === 'DAMAGED' || input.reason === 'ADJUSTMENT_SUB';
    const delta = isDeduction ? -input.quantity : input.quantity;

    const result = await prisma.$transaction(async (tx) => {
      const [store, variant] = await Promise.all([
        tx.store.findFirst({ where: { id: input.storeId, businessId } }),
        tx.productVariant.findFirst({ where: { id: input.productVariantId, businessId } }),
      ]);
      if (!store) throw new AppError(404, 'Store not found in this business.', 'NOT_FOUND');
      if (!variant) throw new AppError(404, 'Product variant not found in this business.', 'NOT_FOUND');

      const existing = await tx.inventory.findUnique({
        where: {
          businessId_storeId_productVariantId: {
            businessId,
            storeId: store.id,
            productVariantId: variant.id,
          },
        },
      });

      const prevQty = existing?.currentStock ?? 0;
      const newQty = prevQty + delta;

      if (newQty < 0) {
        throw new AppError(
          400,
          `Insufficient stock for ${variant.sku} at ${store.name}. Available: ${prevQty}, requested deduction: ${input.quantity}.`,
          'INSUFFICIENT_STOCK'
        );
      }

      const inventory = existing
        ? await tx.inventory.update({
            where: { id: existing.id },
            data: {
              currentStock: newQty,
              ...(input.reason === 'OPENING_STOCK' && existing.openingStock === 0
                ? { openingStock: newQty }
                : {}),
              ...(input.reorderThreshold !== undefined
                ? { reorderThreshold: input.reorderThreshold }
                : {}),
              ...(input.reason === 'STOCK_RECEIVED' || input.reason === 'OPENING_STOCK'
                ? { lastReceivedAt: new Date() }
                : {}),
            },
          })
        : await tx.inventory.create({
            data: {
              businessId,
              storeId: store.id,
              productVariantId: variant.id,
              openingStock: input.reason === 'OPENING_STOCK' ? newQty : 0,
              currentStock: newQty,
              reorderThreshold: input.reorderThreshold ?? 5,
              lastReceivedAt:
                input.reason === 'STOCK_RECEIVED' || input.reason === 'OPENING_STOCK'
                  ? new Date()
                  : null,
            },
          });

      const movement = await tx.inventoryMovement.create({
        data: {
          businessId,
          storeId: store.id,
          productVariantId: variant.id,
          userId: req.auth!.userId,
          previousQuantity: prevQty,
          changeQuantity: delta,
          newQuantity: newQty,
          reason: input.reason,
          referenceType: 'MANUAL_ADJUSTMENT',
          notes: input.notes || null,
        },
      });

      return { inventory, movement };
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'INVENTORY_ADJUSTED',
      entityType: 'Inventory',
      entityId: result.inventory.id,
      metadata: {
        reason: input.reason,
        delta,
        newQuantity: result.inventory.currentStock,
      },
      req,
    });

    res.status(201).json({ success: true, data: result });
  })
);

const transferSchema = z.object({
  fromStoreId: z.string().min(1),
  toStoreId: z.string().min(1),
  productVariantId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  notes: z.string().trim().max(300).optional(),
});

router.post(
  '/transfer',
  requirePermission('inventory:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = transferSchema.parse(req.body);

    if (input.fromStoreId === input.toStoreId) {
      throw new AppError(400, 'Source and destination stores must be different.', 'INVALID_TRANSFER');
    }

    const result = await prisma.$transaction(async (tx) => {
      const [fromStore, toStore, variant] = await Promise.all([
        tx.store.findFirst({ where: { id: input.fromStoreId, businessId } }),
        tx.store.findFirst({ where: { id: input.toStoreId, businessId } }),
        tx.productVariant.findFirst({ where: { id: input.productVariantId, businessId } }),
      ]);

      if (!fromStore || !toStore) {
        throw new AppError(404, 'One or both stores were not found in this business.', 'NOT_FOUND');
      }
      if (!variant) {
        throw new AppError(404, 'Product variant not found in this business.', 'NOT_FOUND');
      }

      const sourceInv = await tx.inventory.findUnique({
        where: {
          businessId_storeId_productVariantId: {
            businessId,
            storeId: fromStore.id,
            productVariantId: variant.id,
          },
        },
      });

      const sourcePrev = sourceInv?.currentStock ?? 0;
      if (!sourceInv || sourcePrev < input.quantity) {
        throw new AppError(
          400,
          `Insufficient stock at ${fromStore.name}. Available: ${sourcePrev}, requested transfer: ${input.quantity}.`,
          'INSUFFICIENT_STOCK'
        );
      }

      const destInv = await tx.inventory.findUnique({
        where: {
          businessId_storeId_productVariantId: {
            businessId,
            storeId: toStore.id,
            productVariantId: variant.id,
          },
        },
      });

      const destPrev = destInv?.currentStock ?? 0;
      const sourceNew = sourcePrev - input.quantity;
      const destNew = destPrev + input.quantity;

      await tx.inventory.update({
        where: { id: sourceInv.id },
        data: { currentStock: sourceNew },
      });

      if (destInv) {
        await tx.inventory.update({
          where: { id: destInv.id },
          data: { currentStock: destNew, lastReceivedAt: new Date() },
        });
      } else {
        await tx.inventory.create({
          data: {
            businessId,
            storeId: toStore.id,
            productVariantId: variant.id,
            openingStock: 0,
            currentStock: destNew,
            reorderThreshold: sourceInv.reorderThreshold,
            lastReceivedAt: new Date(),
          },
        });
      }

      const refId = `TRF-${Date.now()}`;
      const [outMove, inMove] = await Promise.all([
        tx.inventoryMovement.create({
          data: {
            businessId,
            storeId: fromStore.id,
            productVariantId: variant.id,
            userId: req.auth!.userId,
            previousQuantity: sourcePrev,
            changeQuantity: -input.quantity,
            newQuantity: sourceNew,
            reason: 'TRANSFER_OUT',
            referenceType: 'STORE_TRANSFER',
            referenceId: refId,
            notes: input.notes || `Transferred to ${toStore.name}`,
          },
        }),
        tx.inventoryMovement.create({
          data: {
            businessId,
            storeId: toStore.id,
            productVariantId: variant.id,
            userId: req.auth!.userId,
            previousQuantity: destPrev,
            changeQuantity: input.quantity,
            newQuantity: destNew,
            reason: 'TRANSFER_IN',
            referenceType: 'STORE_TRANSFER',
            referenceId: refId,
            notes: input.notes || `Transferred from ${fromStore.name}`,
          },
        }),
      ]);

      return { transferRef: refId, outMove, inMove };
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'INVENTORY_TRANSFERRED',
      entityType: 'InventoryMovement',
      entityId: result.transferRef,
      metadata: input as unknown as Record<string, unknown>,
      req,
    });

    res.status(201).json({ success: true, data: result });
  })
);

export default router;
