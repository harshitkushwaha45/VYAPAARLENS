import type { StockHealthLabel } from '@vyapaarlens/shared';
import { prisma } from '../../lib/prisma.js';

export interface InventoryIntelligenceItem {
  inventoryId: string;
  storeId: string;
  storeName: string;
  storeCode: string;
  productId: string;
  productName: string;
  categoryName: string | null;
  productVariantId: string;
  variantSku: string;
  variantName: string;
  size: string | null;
  color: string | null;
  season: string | null;
  currentStock: number;
  reorderThreshold: number;
  isLowStock: boolean;
  unitCost: number | null;
  unitPrice: number;
  costValue: number | null;
  retailValue: number;
  grossMarginPct: number | null;
  unitsSold30d: number;
  unitsSold90d: number;
  dailyVelocity30d: number;
  dailyVelocity90d: number;
  stockCoverDays: number | null;
  stockCoverAssumption: string;
  lastReceivedAt: Date | null;
  lastSoldAt: Date | null;
  actualStockAgeDays: number | null;
  daysSinceLastSale: number | null;
  ageingBucket: string;
  ageingBasis: 'RECEIPT_DATE' | 'UNAVAILABLE';
  healthLabel: StockHealthLabel;
  healthRationale: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getAgeingBucket(ageDays: number | null): string {
  if (ageDays === null) return 'Receipt Date Unavailable';
  if (ageDays <= 30) return '0-30 days';
  if (ageDays <= 60) return '31-60 days';
  if (ageDays <= 90) return '61-90 days';
  if (ageDays <= 180) return '91-180 days';
  return 'Above 180 days';
}

export async function computeInventoryIntelligence(
  businessId: string,
  options?: { storeId?: string }
) {
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * MS_PER_DAY);
  const d90 = new Date(now.getTime() - 90 * MS_PER_DAY);

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    select: {
      id: true,
      slowMovingDays: true,
      deadStockDays: true,
      marginFloorPercent: true,
    },
  });

  const [inventories, saleItems90d] = await Promise.all([
    prisma.inventory.findMany({
      where: {
        businessId,
        ...(options?.storeId ? { storeId: options.storeId } : {}),
      },
      include: {
        store: { select: { id: true, name: true, code: true } },
        productVariant: {
          include: {
            product: {
              include: { category: { select: { name: true } } },
            },
          },
        },
      },
    }),
    prisma.saleItem.findMany({
      where: {
        businessId,
        sale: {
          soldAt: { gte: d90 },
          ...(options?.storeId ? { storeId: options.storeId } : {}),
        },
      },
      select: {
        productVariantId: true,
        quantity: true,
        sale: { select: { storeId: true, soldAt: true } },
      },
    }),
  ]);

  // Map (storeId::variantId) -> 30d and 90d units sold
  const salesMap = new Map<string, { u30: number; u90: number; maxSoldAt: Date | null }>();
  for (const si of saleItems90d) {
    const key = `${si.sale.storeId}::${si.productVariantId}`;
    const prev = salesMap.get(key) ?? { u30: 0, u90: 0, maxSoldAt: null };
    prev.u90 += si.quantity;
    if (si.sale.soldAt >= d30) prev.u30 += si.quantity;
    if (!prev.maxSoldAt || si.sale.soldAt > prev.maxSoldAt) prev.maxSoldAt = si.sale.soldAt;
    salesMap.set(key, prev);
  }

  const items: InventoryIntelligenceItem[] = inventories.map((inv) => {
    const key = `${inv.storeId}::${inv.productVariantId}`;
    const salesStats = salesMap.get(key) ?? { u30: 0, u90: 0, maxSoldAt: null };

    const unitCost =
      inv.productVariant.purchaseCost !== null
        ? Number(inv.productVariant.purchaseCost)
        : inv.productVariant.product.purchaseCost !== null
          ? Number(inv.productVariant.product.purchaseCost)
          : null;
    const unitPrice =
      inv.productVariant.sellingPrice !== null
        ? Number(inv.productVariant.sellingPrice)
        : Number(inv.productVariant.product.sellingPrice);

    const costValue = unitCost !== null ? Number((unitCost * inv.currentStock).toFixed(2)) : null;
    const retailValue = Number((unitPrice * inv.currentStock).toFixed(2));
    const grossMarginPct =
      unitCost !== null && unitPrice > 0
        ? Number((((unitPrice - unitCost) / unitPrice) * 100).toFixed(2))
        : null;

    const dailyVelocity30d = Number((salesStats.u30 / 30).toFixed(3));
    const dailyVelocity90d = Number((salesStats.u90 / 90).toFixed(3));

    const effectiveLastSold = inv.lastSoldAt ?? salesStats.maxSoldAt;
    const daysSinceLastSale = effectiveLastSold
      ? Math.max(0, Math.floor((now.getTime() - effectiveLastSold.getTime()) / MS_PER_DAY))
      : null;

    // Strictly distinguish receipt-date stock age vs time since last sale
    const actualStockAgeDays = inv.lastReceivedAt
      ? Math.max(0, Math.floor((now.getTime() - inv.lastReceivedAt.getTime()) / MS_PER_DAY))
      : null;
    const ageingBucket = getAgeingBucket(actualStockAgeDays);
    const ageingBasis = actualStockAgeDays !== null ? 'RECEIPT_DATE' : 'UNAVAILABLE';

    let stockCoverDays: number | null = null;
    let stockCoverAssumption = 'No sales in last 90 days; stock cover cannot be projected reliably.';
    if (dailyVelocity90d > 0) {
      stockCoverDays = Math.round(inv.currentStock / dailyVelocity90d);
      stockCoverAssumption = `Based on 90-day velocity (${salesStats.u90} units / 90 days = ${dailyVelocity90d}/day).`;
    }

    // Multi-signal classification (never permanently labels based on one threshold alone)
    let healthLabel: StockHealthLabel = 'HEALTHY';
    let healthRationale = 'Steady sales velocity relative to current stock.';

    if (inv.currentStock === 0) {
      healthLabel = 'NEEDS_ATTENTION';
      healthRationale = 'Out of stock; restock review required if demand remains active.';
    } else {
      const staleDays = daysSinceLastSale ?? actualStockAgeDays ?? 0;
      const highCover = stockCoverDays === null || stockCoverDays > 120;

      if (
        staleDays >= business.deadStockDays &&
        salesStats.u30 === 0 &&
        inv.currentStock >= Math.max(3, inv.reorderThreshold)
      ) {
        healthLabel = 'DEAD_STOCK_CANDIDATE';
        healthRationale = `${inv.currentStock} units on hand with 0 units sold in 30d and ${staleDays} days since last sale/receipt.`;
      } else if (
        staleDays >= business.slowMovingDays &&
        (dailyVelocity90d < 0.08 || highCover)
      ) {
        healthLabel = 'SLOW_MOVING';
        healthRationale = `Low velocity (${salesStats.u90} sold in 90d) with ${staleDays} days since last sale.`;
      } else if (inv.currentStock <= inv.reorderThreshold) {
        healthLabel = 'NEEDS_ATTENTION';
        healthRationale = `Stock (${inv.currentStock}) is at or below reorder threshold (${inv.reorderThreshold}).`;
      } else if (highCover && inv.currentStock > 10) {
        healthLabel = 'MONITOR';
        healthRationale = `Stock cover exceeds 120 days at current pace; monitor sell-through.`;
      }
    }

    return {
      inventoryId: inv.id,
      storeId: inv.store.id,
      storeName: inv.store.name,
      storeCode: inv.store.code,
      productId: inv.productVariant.product.id,
      productName: inv.productVariant.product.name,
      categoryName: inv.productVariant.product.category?.name ?? null,
      productVariantId: inv.productVariantId,
      variantSku: inv.productVariant.sku,
      variantName: inv.productVariant.variantName,
      size: inv.productVariant.size,
      color: inv.productVariant.color,
      season: inv.productVariant.product.season,
      currentStock: inv.currentStock,
      reorderThreshold: inv.reorderThreshold,
      isLowStock: inv.currentStock <= inv.reorderThreshold,
      unitCost,
      unitPrice,
      costValue,
      retailValue,
      grossMarginPct,
      unitsSold30d: salesStats.u30,
      unitsSold90d: salesStats.u90,
      dailyVelocity30d,
      dailyVelocity90d,
      stockCoverDays,
      stockCoverAssumption,
      lastReceivedAt: inv.lastReceivedAt,
      lastSoldAt: effectiveLastSold,
      actualStockAgeDays,
      daysSinceLastSale,
      ageingBucket,
      ageingBasis,
      healthLabel,
      healthRationale,
    };
  });

  // Ageing buckets aggregation
  const bucketNames = [
    '0-30 days',
    '31-60 days',
    '61-90 days',
    '91-180 days',
    'Above 180 days',
    'Receipt Date Unavailable',
  ];
  const ageingBuckets = bucketNames.map((bucket) => {
    const matching = items.filter((i) => i.ageingBucket === bucket);
    return {
      bucket,
      skuCount: matching.length,
      units: matching.reduce((s, i) => s + i.currentStock, 0),
      costValue: matching.reduce((s, i) => s + (i.costValue ?? 0), 0),
      retailValue: matching.reduce((s, i) => s + i.retailValue, 0),
    };
  });

  const totals = {
    totalSkus: items.length,
    totalUnits: items.reduce((s, i) => s + i.currentStock, 0),
    purchaseCostValue: items.reduce((s, i) => s + (i.costValue ?? 0), 0),
    potentialRetailValue: items.reduce((s, i) => s + i.retailValue, 0),
    skusWithReliableCost: items.filter((i) => i.unitCost !== null).length,
    lowStockCount: items.filter((i) => i.isLowStock).length,
    slowMovingCount: items.filter((i) => i.healthLabel === 'SLOW_MOVING').length,
    deadStockCandidateCount: items.filter((i) => i.healthLabel === 'DEAD_STOCK_CANDIDATE').length,
    deadStockCostLockup: items
      .filter((i) => i.healthLabel === 'DEAD_STOCK_CANDIDATE' || i.healthLabel === 'SLOW_MOVING')
      .reduce((s, i) => s + (i.costValue ?? 0), 0),
  };

  return {
    thresholds: {
      slowMovingDays: business.slowMovingDays,
      deadStockDays: business.deadStockDays,
      marginFloorPercent: Number(business.marginFloorPercent),
    },
    totals,
    ageingBuckets,
    items,
  };
}

export async function generateDeadStockRecoveryPlan(businessId: string) {
  const intel = await computeInventoryIntelligence(businessId);
  const marginFloorPct = intel.thresholds.marginFloorPercent;

  const candidates = intel.items.filter(
    (item) =>
      item.currentStock > 0 &&
      (item.healthLabel === 'DEAD_STOCK_CANDIDATE' || item.healthLabel === 'SLOW_MOVING')
  );

  // Check if another store has better velocity for same variant to suggest inter-store transfer
  const variantStoreVelocity = new Map<string, Array<{ storeId: string; storeName: string; u90: number }>>();
  for (const item of intel.items) {
    const arr = variantStoreVelocity.get(item.productVariantId) ?? [];
    arr.push({ storeId: item.storeId, storeName: item.storeName, u90: item.unitsSold90d });
    variantStoreVelocity.set(item.productVariantId, arr);
  }

  const createdOrUpdated = [];

  for (const c of candidates) {
    const peers = (variantStoreVelocity.get(c.productVariantId) ?? []).filter(
      (p) => p.storeId !== c.storeId && p.u90 > c.unitsSold90d + 2
    );

    let actionType: 'DISCOUNT' | 'BUNDLE' | 'INTER_STORE_TRANSFER' | 'PROMOTE_VARIANT' = 'DISCOUNT';
    let suggestedDiscountPct: number | null = 15;
    let rationale = `${c.currentStock} units at ${c.storeName} (${c.variantName}) with ${c.daysSinceLastSale ?? 'unknown'} days since last sale.`;

    if (peers.length > 0) {
      actionType = 'INTER_STORE_TRANSFER';
      suggestedDiscountPct = null;
      rationale += ` ${peers[0].storeName} sold ${peers[0].u90} units in 90d — consider transferring stock instead of discounting.`;
    } else if (c.currentStock >= 20) {
      actionType = 'BUNDLE';
      suggestedDiscountPct = 15;
      rationale += ` High remaining stock (${c.currentStock} units): pair with fast-moving staples as a value bundle.`;
    } else {
      actionType = 'DISCOUNT';
      suggestedDiscountPct = c.healthLabel === 'DEAD_STOCK_CANDIDATE' ? 20 : 12;
      rationale += ` Limited-time ${suggestedDiscountPct}% promotional markdown to recover working capital.`;
    }

    let suggestedPrice = c.unitPrice;
    let belowMarginFloor = false;

    if (suggestedDiscountPct !== null) {
      const rawDiscountPrice = Number((c.unitPrice * (1 - suggestedDiscountPct / 100)).toFixed(2));
      if (c.unitCost !== null) {
        const minAllowedPrice = Number((c.unitCost / (1 - marginFloorPct / 100)).toFixed(2));
        if (rawDiscountPrice < minAllowedPrice) {
          // Safeguard: clamp to margin floor unless owner explicitly overrides
          if (c.unitPrice >= minAllowedPrice) {
            suggestedPrice = minAllowedPrice;
            suggestedDiscountPct = Number(
              (((c.unitPrice - minAllowedPrice) / c.unitPrice) * 100).toFixed(1)
            );
            rationale += ` Discount automatically capped at ₹${minAllowedPrice} to respect your ${marginFloorPct}% margin floor.`;
          } else {
            suggestedPrice = rawDiscountPrice;
            belowMarginFloor = true;
            rationale += ` WARNING: Suggested price ₹${rawDiscountPrice} is below your ${marginFloorPct}% margin floor and requires explicit owner override.`;
          }
        } else {
          suggestedPrice = rawDiscountPrice;
        }
      } else {
        suggestedPrice = rawDiscountPrice;
      }
    }

    const estMin = Number((c.currentStock * suggestedPrice * 0.45).toFixed(2));
    const estMax = Number((c.currentStock * suggestedPrice * 0.8).toFixed(2));

    const existingPending = await prisma.deadStockRecommendation.findFirst({
      where: {
        businessId,
        productVariantId: c.productVariantId,
        storeId: c.storeId,
        status: 'PENDING_APPROVAL',
      },
    });

    const record = existingPending
      ? await prisma.deadStockRecommendation.update({
          where: { id: existingPending.id },
          data: {
            actionType,
            currentStock: c.currentStock,
            costValue: c.costValue,
            retailValue: c.retailValue,
            suggestedDiscountPct,
            suggestedPrice,
            marginFloorPct,
            belowMarginFloor,
            estimatedRecoveryMin: estMin,
            estimatedRecoveryMax: estMax,
            rationale,
          },
        })
      : await prisma.deadStockRecommendation.create({
          data: {
            businessId,
            productId: c.productId,
            productVariantId: c.productVariantId,
            storeId: c.storeId,
            actionType,
            currentStock: c.currentStock,
            costValue: c.costValue,
            retailValue: c.retailValue,
            suggestedDiscountPct,
            suggestedPrice,
            marginFloorPct,
            belowMarginFloor,
            estimatedRecoveryMin: estMin,
            estimatedRecoveryMax: estMax,
            rationale,
            status: 'PENDING_APPROVAL',
          },
        });

    createdOrUpdated.push(record);
  }

  return createdOrUpdated;
}
