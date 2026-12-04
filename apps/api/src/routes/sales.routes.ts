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
  requirePermission('sales:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const storeId = typeof req.query.storeId === 'string' ? req.query.storeId : '';
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const sales = await prisma.sale.findMany({
      where: {
        businessId,
        ...(storeId ? { storeId } : {}),
        ...(from || to
          ? {
              soldAt: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(to) } : {}),
              },
            }
          : {}),
        ...(search
          ? {
              OR: [
                { invoiceNumber: { contains: search, mode: 'insensitive' } },
                { customer: { name: { contains: search, mode: 'insensitive' } } },
                { customer: { mobile: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        store: { select: { id: true, name: true, code: true } },
        customer: { select: { id: true, name: true, mobile: true } },
        items: {
          include: {
            product: { select: { id: true, name: true } },
            productVariant: { select: { id: true, sku: true, variantName: true } },
          },
        },
      },
      orderBy: { soldAt: 'desc' },
      take: 150,
    });

    res.json({
      success: true,
      data: sales.map((s) => ({
        ...s,
        subtotal: Number(s.subtotal),
        discountAmount: Number(s.discountAmount),
        taxAmount: Number(s.taxAmount),
        totalAmount: Number(s.totalAmount),
        items: s.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          discountAmount: Number(i.discountAmount),
          lineTotal: Number(i.lineTotal),
          unitCostAtSale: i.unitCostAtSale !== null ? Number(i.unitCostAtSale) : null,
        })),
      })),
    });
  })
);

const createSaleSchema = z.object({
  storeId: z.string().min(1),
  customerId: z.string().optional(),
  invoiceNumber: z.string().trim().min(1).max(80).optional(),
  soldAt: z.string().optional(),
  paymentMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CREDIT']).default('UPI'),
  discountAmount: z.coerce.number().min(0).default(0),
  taxAmount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        productVariantId: z.string().min(1),
        quantity: z.coerce.number().int().positive(),
        unitPrice: z.coerce.number().positive().optional(),
        discountAmount: z.coerce.number().min(0).default(0),
      })
    )
    .min(1),
});

router.post(
  '/',
  requirePermission('sales:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = createSaleSchema.parse(req.body);
    const soldAt = input.soldAt ? new Date(input.soldAt) : new Date();
    const invoiceNumber =
      input.invoiceNumber || `INV-${Date.now().toString().slice(-8)}`;

    const sale = await prisma.$transaction(async (tx) => {
      const store = await tx.store.findFirst({ where: { id: input.storeId, businessId } });
      if (!store) throw new AppError(404, 'Store not found in this business.', 'NOT_FOUND');

      if (input.customerId) {
        const cust = await tx.customer.findFirst({
          where: { id: input.customerId, businessId, deletedAt: null },
        });
        if (!cust) throw new AppError(404, 'Customer not found in this business.', 'NOT_FOUND');
      }

      let subtotal = 0;
      const lineCreates: Array<{
        businessId: string;
        productId: string;
        productVariantId: string;
        quantity: number;
        unitPrice: number;
        discountAmount: number;
        lineTotal: number;
        unitCostAtSale: number | null;
      }> = [];

      for (const line of input.items) {
        const variant = await tx.productVariant.findFirst({
          where: { id: line.productVariantId, businessId },
          include: { product: true },
        });
        if (!variant) {
          throw new AppError(404, `Variant ${line.productVariantId} not found.`, 'NOT_FOUND');
        }

        const inv = await tx.inventory.findUnique({
          where: {
            businessId_storeId_productVariantId: {
              businessId,
              storeId: store.id,
              productVariantId: variant.id,
            },
          },
        });

        const prevStock = inv?.currentStock ?? 0;
        if (!inv || prevStock < line.quantity) {
          throw new AppError(
            400,
            `Insufficient stock for ${variant.sku} at ${store.name}. Available: ${prevStock}.`,
            'INSUFFICIENT_STOCK'
          );
        }

        const newStock = prevStock - line.quantity;
        await tx.inventory.update({
          where: { id: inv.id },
          data: { currentStock: newStock, lastSoldAt: soldAt },
        });

        await tx.inventoryMovement.create({
          data: {
            businessId,
            storeId: store.id,
            productVariantId: variant.id,
            userId: req.auth!.userId,
            previousQuantity: prevStock,
            changeQuantity: -line.quantity,
            newQuantity: newStock,
            reason: 'SALE',
            referenceType: 'SALE',
            referenceId: invoiceNumber,
            notes: `Sold via POS invoice ${invoiceNumber}`,
          },
        });

        const unitPrice =
          line.unitPrice ??
          (variant.sellingPrice !== null
            ? Number(variant.sellingPrice)
            : Number(variant.product.sellingPrice));
        const unitCost =
          variant.purchaseCost !== null
            ? Number(variant.purchaseCost)
            : variant.product.purchaseCost !== null
              ? Number(variant.product.purchaseCost)
              : null;

        const lineTotal = Math.max(0, unitPrice * line.quantity - line.discountAmount);
        subtotal += lineTotal;

        lineCreates.push({
          businessId,
          productId: variant.productId,
          productVariantId: variant.id,
          quantity: line.quantity,
          unitPrice,
          discountAmount: line.discountAmount,
          lineTotal,
          unitCostAtSale: unitCost,
        });
      }

      const totalAmount = Math.max(0, subtotal - input.discountAmount + input.taxAmount);

      const createdSale = await tx.sale.create({
        data: {
          businessId,
          storeId: store.id,
          customerId: input.customerId || null,
          createdByUserId: req.auth!.userId,
          invoiceNumber,
          soldAt,
          subtotal,
          discountAmount: input.discountAmount,
          taxAmount: input.taxAmount,
          totalAmount,
          paymentMethod: input.paymentMethod,
          channel: 'POS',
          notes: input.notes || null,
          items: { create: lineCreates },
        },
        include: { items: true },
      });

      if (input.customerId) {
        await tx.customer.update({
          where: { id: input.customerId },
          data: {
            totalSpend: { increment: totalAmount },
            orderCount: { increment: 1 },
            lastPurchaseAt: soldAt,
          },
        });
      }

      return createdSale;
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'SALE_RECORDED',
      entityType: 'Sale',
      entityId: sale.id,
      metadata: { invoiceNumber: sale.invoiceNumber, totalAmount: Number(sale.totalAmount) },
      req,
    });

    res.status(201).json({
      success: true,
      data: { ...sale, totalAmount: Number(sale.totalAmount), subtotal: Number(sale.subtotal) },
    });
  })
);

export default router;
