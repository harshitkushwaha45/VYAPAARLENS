import { prisma } from '../../lib/prisma.js';
import { computeInventoryIntelligence } from '../intelligence/inventoryIntelligence.js';

export type DatePreset = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

export interface AnalyticsFilter {
  preset?: DatePreset;
  from?: string;
  to?: string;
  storeId?: string;
  categoryId?: string;
  productId?: string;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export function resolveDateWindow(filter: AnalyticsFilter): { start: Date; end: Date; label: string } {
  const now = new Date();
  const preset = filter.preset || '30d';

  if (preset === 'today') {
    return { start: startOfDay(now), end: endOfDay(now), label: 'Today' };
  }
  if (preset === 'yesterday') {
    const y = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return { start: startOfDay(y), end: endOfDay(y), label: 'Yesterday' };
  }
  if (preset === '7d') {
    const s = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    return { start: startOfDay(s), end: endOfDay(now), label: 'Last 7 days' };
  }
  if (preset === '90d') {
    const s = new Date(now.getTime() - 89 * 24 * 60 * 60 * 1000);
    return { start: startOfDay(s), end: endOfDay(now), label: 'Last 90 days' };
  }
  if (preset === 'custom' && filter.from && filter.to) {
    return {
      start: startOfDay(new Date(filter.from)),
      end: endOfDay(new Date(filter.to)),
      label: `${filter.from} to ${filter.to}`,
    };
  }
  const s = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  return { start: startOfDay(s), end: endOfDay(now), label: 'Last 30 days' };
}

export async function computeBusinessAnalytics(businessId: string, filter: AnalyticsFilter) {
  const { start, end, label } = resolveDateWindow(filter);
  const windowMs = Math.max(24 * 60 * 60 * 1000, end.getTime() - start.getTime());
  const prevStart = new Date(start.getTime() - windowMs);
  const prevEnd = new Date(start.getTime() - 1);

  const now = new Date();
  const todayStart = startOfDay(now);
  const yesterdayStart = startOfDay(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const yesterdayEnd = endOfDay(yesterdayStart);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const saleBaseWhere = {
    businessId,
    ...(filter.storeId ? { storeId: filter.storeId } : {}),
  };

  const [periodSales, previousSales, todayAgg, yesterdayAgg, monthAgg, intel, totalSalesAllTime] =
    await Promise.all([
      prisma.sale.findMany({
        where: { ...saleBaseWhere, soldAt: { gte: start, lte: end } },
        include: {
          store: { select: { id: true, name: true, code: true } },
          items: {
            where: {
              ...(filter.productId ? { productId: filter.productId } : {}),
              ...(filter.categoryId ? { product: { categoryId: filter.categoryId } } : {}),
            },
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  purchaseCost: true,
                  category: { select: { id: true, name: true } },
                },
              },
              productVariant: { select: { id: true, sku: true, variantName: true } },
            },
          },
        },
        orderBy: { soldAt: 'asc' },
      }),
      prisma.sale.aggregate({
        where: { ...saleBaseWhere, soldAt: { gte: prevStart, lte: prevEnd } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.sale.aggregate({
        where: { ...saleBaseWhere, soldAt: { gte: todayStart, lte: endOfDay(now) } },
        _sum: { totalAmount: true },
      }),
      prisma.sale.aggregate({
        where: { ...saleBaseWhere, soldAt: { gte: yesterdayStart, lte: yesterdayEnd } },
        _sum: { totalAmount: true },
      }),
      prisma.sale.aggregate({
        where: { ...saleBaseWhere, soldAt: { gte: monthStart, lte: endOfDay(now) } },
        _sum: { totalAmount: true },
      }),
      computeInventoryIntelligence(businessId, { storeId: filter.storeId }),
      prisma.sale.count({ where: { businessId } }),
    ]);

  let periodRevenue = 0;
  let unitsSold = 0;
  let transactionCount = 0;
  let revenueWithCost = 0;
  let totalCostWithData = 0;

  const dailyMap = new Map<string, { date: string; revenue: number; transactions: number; units: number }>();
  const monthlyMap = new Map<string, { month: string; revenue: number; transactions: number }>();
  const productMap = new Map<
    string,
    {
      productId: string;
      name: string;
      sku: string;
      category: string;
      revenue: number;
      unitsSold: number;
      costSum: number;
      revenueWithCost: number;
    }
  >();
  const categoryMap = new Map<string, { category: string; revenue: number; unitsSold: number }>();
  const storeMap = new Map<
    string,
    { storeId: string; storeName: string; storeCode: string; revenue: number; transactions: number; unitsSold: number }
  >();

  for (const sale of periodSales) {
    const items = sale.items;
    if ((filter.productId || filter.categoryId) && items.length === 0) continue;

    transactionCount += 1;
    const saleRev =
      filter.productId || filter.categoryId
        ? items.reduce((s, it) => s + Number(it.lineTotal), 0)
        : Number(sale.totalAmount);
    periodRevenue += saleRev;

    const dayKey = sale.soldAt.toISOString().slice(0, 10);
    const monthKey = sale.soldAt.toISOString().slice(0, 7);

    const dayEntry = dailyMap.get(dayKey) ?? { date: dayKey, revenue: 0, transactions: 0, units: 0 };
    dayEntry.revenue += saleRev;
    dayEntry.transactions += 1;

    const monthEntry = monthlyMap.get(monthKey) ?? { month: monthKey, revenue: 0, transactions: 0 };
    monthEntry.revenue += saleRev;
    monthEntry.transactions += 1;

    const storeEntry = storeMap.get(sale.storeId) ?? {
      storeId: sale.storeId,
      storeName: sale.store.name,
      storeCode: sale.store.code,
      revenue: 0,
      transactions: 0,
      unitsSold: 0,
    };
    storeEntry.revenue += saleRev;
    storeEntry.transactions += 1;

    for (const item of items) {
      unitsSold += item.quantity;
      dayEntry.units += item.quantity;
      storeEntry.unitsSold += item.quantity;

      const lineTotal = Number(item.lineTotal);
      const unitCost =
        item.unitCostAtSale !== null
          ? Number(item.unitCostAtSale)
          : item.product.purchaseCost !== null
            ? Number(item.product.purchaseCost)
            : null;

      if (unitCost !== null) {
        revenueWithCost += lineTotal;
        totalCostWithData += unitCost * item.quantity;
      }

      const prod = productMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.product.name,
        sku: item.product.sku,
        category: item.product.category?.name ?? 'Uncategorized',
        revenue: 0,
        unitsSold: 0,
        costSum: 0,
        revenueWithCost: 0,
      };
      prod.revenue += lineTotal;
      prod.unitsSold += item.quantity;
      if (unitCost !== null) {
        prod.costSum += unitCost * item.quantity;
        prod.revenueWithCost += lineTotal;
      }
      productMap.set(item.productId, prod);

      const catName = item.product.category?.name ?? 'Uncategorized';
      const cat = categoryMap.get(catName) ?? { category: catName, revenue: 0, unitsSold: 0 };
      cat.revenue += lineTotal;
      cat.unitsSold += item.quantity;
      categoryMap.set(catName, cat);
    }

    dailyMap.set(dayKey, dayEntry);
    monthlyMap.set(monthKey, monthEntry);
    storeMap.set(sale.storeId, storeEntry);
  }

  const prevRevenue = Number(previousSales._sum.totalAmount ?? 0);
  const revenueChangePct =
    prevRevenue > 0 ? Number((((periodRevenue - prevRevenue) / prevRevenue) * 100).toFixed(2)) : null;

  const hasReliableGrossMargin = revenueWithCost > 0;
  const grossProfit = hasReliableGrossMargin ? Number((revenueWithCost - totalCostWithData).toFixed(2)) : null;
  const grossMarginPercent =
    hasReliableGrossMargin && revenueWithCost > 0
      ? Number((((revenueWithCost - totalCostWithData) / revenueWithCost) * 100).toFixed(2))
      : null;

  const productPerf = Array.from(productMap.values())
    .map((p) => ({
      productId: p.productId,
      name: p.name,
      sku: p.sku,
      category: p.category,
      revenue: Number(p.revenue.toFixed(2)),
      unitsSold: p.unitsSold,
      grossMarginPct:
        p.revenueWithCost > 0
          ? Number((((p.revenueWithCost - p.costSum) / p.revenueWithCost) * 100).toFixed(2))
          : null,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Inventory distribution by category
  const invByCat = new Map<string, { category: string; units: number; costValue: number; retailValue: number }>();
  for (const item of intel.items) {
    const cName = item.categoryName || 'Uncategorized';
    const curr = invByCat.get(cName) ?? { category: cName, units: 0, costValue: 0, retailValue: 0 };
    curr.units += item.currentStock;
    curr.costValue += item.costValue ?? 0;
    curr.retailValue += item.retailValue;
    invByCat.set(cName, curr);
  }

  const hasData = totalSalesAllTime > 0 || intel.totals.totalSkus > 0;

  return {
    hasData,
    window: { label, start: start.toISOString(), end: end.toISOString() },
    kpis: {
      todayRevenue: Number(todayAgg._sum.totalAmount ?? 0),
      yesterdayRevenue: Number(yesterdayAgg._sum.totalAmount ?? 0),
      monthlyRevenue: Number(monthAgg._sum.totalAmount ?? 0),
      periodRevenue: Number(periodRevenue.toFixed(2)),
      previousPeriodRevenue: Number(prevRevenue.toFixed(2)),
      revenueChangePct,
      totalTransactions: transactionCount,
      unitsSold,
      averageTransactionValue:
        transactionCount > 0 ? Number((periodRevenue / transactionCount).toFixed(2)) : 0,
      grossProfit,
      grossMarginPercent,
      costCoveragePercent:
        periodRevenue > 0 ? Number(((revenueWithCost / periodRevenue) * 100).toFixed(1)) : 0,
      inventoryQuantity: intel.totals.totalUnits,
      inventoryCostValue: intel.totals.purchaseCostValue,
      inventoryRetailValue: intel.totals.potentialRetailValue,
      lowStockCount: intel.totals.lowStockCount,
      slowMovingCount: intel.totals.slowMovingCount,
      deadStockCandidateCount: intel.totals.deadStockCandidateCount,
    },
    financialDefinitions: {
      revenueDefinition: 'Sum of billed sales totals (after line discounts) in the selected period.',
      grossProfitNote: hasReliableGrossMargin
        ? 'Gross profit and gross margin are calculated strictly on line items with verified purchase cost data.'
        : 'Gross margin is omitted because purchase cost information is missing for sold items.',
      netProfitNote:
        'Net profit is intentionally not calculated because store operating expenses (rent, payroll, utilities) are not captured.',
    },
    charts: {
      dailySales: Array.from(dailyMap.values()),
      monthlyRevenue: Array.from(monthlyMap.values()),
      topProducts: productPerf.slice(0, 10),
      categoryPerformance: Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue),
      storeSales: Array.from(storeMap.values()).sort((a, b) => b.revenue - a.revenue),
      ageingBuckets: intel.ageingBuckets,
      inventoryDistribution: Array.from(invByCat.values()),
    },
    attentionProducts: intel.items
      .filter((i) => i.healthLabel !== 'HEALTHY')
      .slice(0, 15),
  };
}
