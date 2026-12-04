import { prisma } from '../../lib/prisma.js';
import { computeBusinessAnalytics } from '../analytics/salesAnalytics.js';
import { computeInventoryIntelligence } from '../intelligence/inventoryIntelligence.js';
import { generateAICompletion, type AIProviderName } from './aiProvider.js';

function formatINRSimple(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export async function runBusinessInsightsQuery(params: {
  businessId: string;
  userId: string;
  question: string;
  language?: 'en' | 'hi';
  preferredProvider?: AIProviderName;
}) {
  const lang = params.language === 'hi' ? 'hi' : 'en';
  const q = params.question.toLowerCase();

  // Controlled read-only backend analytics calls strictly scoped to businessId
  const [analytics30d, intel, business] = await Promise.all([
    computeBusinessAnalytics(params.businessId, { preset: '30d' }),
    computeInventoryIntelligence(params.businessId),
    prisma.business.findUniqueOrThrow({
      where: { id: params.businessId },
      select: { name: true, marginFloorPercent: true },
    }),
  ]);

  const topProducts = analytics30d.charts.topProducts.slice(0, 5);
  const categories = analytics30d.charts.categoryPerformance;
  const lowStock = intel.items.filter((i) => i.isLowStock).slice(0, 8);
  const slowOrDead = intel.items
    .filter((i) => i.healthLabel === 'DEAD_STOCK_CANDIDATE' || i.healthLabel === 'SLOW_MOVING')
    .sort((a, b) => (b.costValue ?? b.retailValue) - (a.costValue ?? a.retailValue))
    .slice(0, 8);

  const evidence = {
    businessName: business.name,
    hasData: analytics30d.hasData,
    kpis30d: analytics30d.kpis,
    topProducts,
    categoryPerformance: categories,
    lowStockItems: lowStock.map((i) => ({
      product: i.productName,
      variant: i.variantName,
      sku: i.variantSku,
      store: i.storeName,
      currentStock: i.currentStock,
      reorderThreshold: i.reorderThreshold,
    })),
    slowAndDeadStock: slowOrDead.map((i) => ({
      product: i.productName,
      variant: i.variantName,
      sku: i.variantSku,
      store: i.storeName,
      currentStock: i.currentStock,
      daysSinceLastSale: i.daysSinceLastSale,
      costValue: i.costValue,
      retailValue: i.retailValue,
      healthLabel: i.healthLabel,
    })),
    slowDeadCostLockup: intel.totals.deadStockCostLockup,
  };

  if (!analytics30d.hasData) {
    const emptyReply =
      lang === 'hi'
        ? `${business.name} में अभी तक कोई उत्पाद, इन्वेंटरी या बिक्री डेटा अपलोड नहीं किया गया है। कृपया पहले उत्पाद जोड़ें या Excel/CSV के माध्यम से डेटा इम्पोर्ट करें।`
        : `${business.name} has no uploaded products, inventory, or sales data yet. Add products or import your Excel/CSV sheets first so insights reflect your real store metrics.`;

    return {
      answer: emptyReply,
      language: lang,
      providerUsed: 'deterministic',
      readOnlyNotice: 'Read-only analytics mode. No fabricated metrics.',
      evidence,
    };
  }

  // Try configured external LLM with strict grounded evidence
  const systemPrompt = [
    'You are the VyapaarLens Read-Only Business Insights Assistant.',
    `Respond in ${lang === 'hi' ? 'Hindi (Devanagari script with clear business terms)' : 'clear, practical Indian retail English'}.`,
    'CRITICAL RULES:',
    '1. Use ONLY the verified numbers and product names inside the JSON evidence.',
    '2. NEVER invent revenue, stock quantities, margins, or customer figures.',
    '3. Remind the owner that pricing/discount changes require explicit owner approval.',
    '4. Distinguish revenue from gross profit; state clearly if cost data is missing.',
  ].join('\n');

  const llm = await generateAICompletion({
    provider: params.preferredProvider,
    systemPrompt,
    userPrompt: `Owner Question: "${params.question}"\n\nVerified Business Data JSON:\n${JSON.stringify(evidence, null, 2)}`,
  });

  let answer = llm.text;

  // Deterministic bilingual fallback when AI key is absent or unavailable
  if (!answer) {
    answer = buildDeterministicAnswer(q, lang, evidence);
  }

  await prisma.aIInsight.create({
    data: {
      businessId: params.businessId,
      createdByUserId: params.userId,
      category: 'ASSISTANT_QUERY',
      title: params.question.slice(0, 120),
      summary: answer,
      language: lang,
      provider: llm.providerUsed === 'none' ? 'deterministic' : llm.providerUsed,
      dataEvidenceJson: evidence as object,
    },
  });

  return {
    answer,
    language: lang,
    providerUsed: llm.providerUsed === 'none' ? 'deterministic' : llm.providerUsed,
    fallbackReason: llm.fallbackReason,
    readOnlyNotice: 'Read-only mode: grounded strictly in authenticated store records.',
    evidence,
  };
}

function buildDeterministicAnswer(
  q: string,
  lang: 'en' | 'hi',
  ev: {
    businessName: string;
    kpis30d: {
      periodRevenue: number;
      previousPeriodRevenue: number;
      revenueChangePct: number | null;
      totalTransactions: number;
      unitsSold: number;
      monthlyRevenue: number;
      inventoryCostValue: number;
      inventoryRetailValue: number;
      lowStockCount: number;
      slowMovingCount: number;
      deadStockCandidateCount: number;
    };
    topProducts: Array<{ name: string; sku: string; revenue: number; unitsSold: number }>;
    categoryPerformance: Array<{ category: string; revenue: number; unitsSold: number }>;
    lowStockItems: Array<{ product: string; variant: string; currentStock: number; reorderThreshold: number; store: string }>;
    slowAndDeadStock: Array<{ product: string; variant: string; currentStock: number; daysSinceLastSale: number | null; costValue: number | null; retailValue: number; healthLabel: string }>;
    slowDeadCostLockup: number;
  }
): string {
  const isHindi = lang === 'hi';

  if (q.includes('best') || q.includes('top') || q.includes('perform') || q.includes('सबसे अच्छा') || q.includes('बेस्ट')) {
    if (ev.topProducts.length === 0) {
      return isHindi
        ? 'पिछले 30 दिनों में कोई बिक्री रिकॉर्ड नहीं मिली।'
        : 'No product sales were recorded in the last 30 days.';
    }
    const lines = ev.topProducts.map(
      (p, idx) =>
        `${idx + 1}. ${p.name} (${p.sku}): ${p.unitsSold} units — ${formatINRSimple(p.revenue)}`
    );
    return isHindi
      ? `पिछले 30 दिनों में शीर्ष उत्पाद:\n${lines.join('\n')}`
      : `Top performing products in the last 30 days:\n${lines.join('\n')}`;
  }

  if (
    q.includes('restock') ||
    q.includes('low stock') ||
    q.includes('reorder') ||
    q.includes('कम स्टॉक') ||
    q.includes('रीस्टॉक')
  ) {
    if (ev.lowStockItems.length === 0) {
      return isHindi
        ? 'वर्तमान में कोई भी वेरिएंट अपने रीऑर्डर स्तर से नीचे नहीं है।'
        : 'No variants are currently at or below their configured reorder threshold.';
    }
    const lines = ev.lowStockItems.map(
      (i) =>
        `• ${i.product} (${i.variant}) @ ${i.store}: ${i.currentStock} left (threshold: ${i.reorderThreshold})`
    );
    return isHindi
      ? `रीस्टॉक की आवश्यकता वाले ${ev.kpis30d.lowStockCount} उत्पाद:\n${lines.join('\n')}`
      : `${ev.kpis30d.lowStockCount} variant(s) require restocking attention:\n${lines.join('\n')}`;
  }

  if (
    q.includes('discount') ||
    q.includes('dead') ||
    q.includes('slow') ||
    q.includes('not sold') ||
    q.includes('tied up') ||
    q.includes('छूट') ||
    q.includes('डेड स्टॉक') ||
    q.includes('धीमा')
  ) {
    if (ev.slowAndDeadStock.length === 0) {
      return isHindi
        ? 'वर्तमान थ्रेसहोल्ड के अनुसार कोई धीमा या डेड-स्टॉक आइटम नहीं मिला।'
        : 'No slow-moving or dead-stock candidates were flagged under your current thresholds.';
    }
    const lines = ev.slowAndDeadStock.map(
      (i) =>
        `• ${i.product} (${i.variant}): ${i.currentStock} units, ${i.daysSinceLastSale ?? 'N/A'}d since last sale, cost value ${i.costValue !== null ? formatINRSimple(i.costValue) : 'N/A'} [${i.healthLabel}]`
    );
    return isHindi
      ? `धीमे और डेड-स्टॉक उत्पादों में लगभग ${formatINRSimple(ev.slowDeadCostLockup)} की क्रय-लागत पूंजी अटकी है:\n${lines.join('\n')}\n(सुझाव: डेड-स्टॉक रिकवरी कोपायलट में मालिक की स्वीकृति के साथ बंडल या छूट की समीक्षा करें।)`
      : `Purchase-cost capital tied up in slow-moving & dead-stock candidates is ${formatINRSimple(ev.slowDeadCostLockup)}:\n${lines.join('\n')}\nReview margin-safe discount & bundle options inside Dead Stock Copilot (owner approval required before changing prices).`;
  }

  if (q.includes('categor') || q.includes('श्रेणी')) {
    if (ev.categoryPerformance.length === 0) {
      return isHindi ? 'श्रेणी-वार बिक्री डेटा उपलब्ध नहीं है।' : 'No category sales data found for the last 30 days.';
    }
    const lines = ev.categoryPerformance.map(
      (c) => `• ${c.category}: ${formatINRSimple(c.revenue)} (${c.unitsSold} units)`
    );
    return isHindi
      ? `पिछले 30 दिनों का श्रेणी प्रदर्शन:\n${lines.join('\n')}`
      : `Category performance (last 30 days):\n${lines.join('\n')}`;
  }

  if (q.includes('compar') || q.includes('month') || q.includes('तुलना') || q.includes('महीने')) {
    const pct =
      ev.kpis30d.revenueChangePct !== null ? `${ev.kpis30d.revenueChangePct > 0 ? '+' : ''}${ev.kpis30d.revenueChangePct}%` : 'N/A (no prior period sales)';
    return isHindi
      ? `पिछले 30 दिनों की बिक्री ${formatINRSimple(ev.kpis30d.periodRevenue)} (${ev.kpis30d.totalTransactions} बिल, ${ev.kpis30d.unitsSold} यूनिट) रही। पिछले 30 दिन की अवधि (${formatINRSimple(ev.kpis30d.previousPeriodRevenue)}) की तुलना में बदलाव: ${pct}।`
      : `Last 30 days revenue: ${formatINRSimple(ev.kpis30d.periodRevenue)} across ${ev.kpis30d.totalTransactions} bills (${ev.kpis30d.unitsSold} units). Prior 30-day period: ${formatINRSimple(ev.kpis30d.previousPeriodRevenue)} (change: ${pct}).`;
  }

  return isHindi
    ? `${ev.businessName} सारांश (पिछले 30 दिन):\n• राजस्व: ${formatINRSimple(ev.kpis30d.periodRevenue)} (${ev.kpis30d.unitsSold} यूनिट)\n• इन्वेंटरी मूल्य (क्रय लागत / खुदरा मूल्य): ${formatINRSimple(ev.kpis30d.inventoryCostValue)} / ${formatINRSimple(ev.kpis30d.inventoryRetailValue)}\n• कम स्टॉक अलर्ट: ${ev.kpis30d.lowStockCount} | धीमा स्टॉक: ${ev.kpis30d.slowMovingCount} | डेड स्टॉक संभावित: ${ev.kpis30d.deadStockCandidateCount}`
    : `${ev.businessName} Summary (Last 30 days):\n• Revenue: ${formatINRSimple(ev.kpis30d.periodRevenue)} (${ev.kpis30d.totalTransactions} bills, ${ev.kpis30d.unitsSold} units)\n• Inventory Valuation: ${formatINRSimple(ev.kpis30d.inventoryCostValue)} purchase cost / ${formatINRSimple(ev.kpis30d.inventoryRetailValue)} potential retail\n• Alerts: ${ev.kpis30d.lowStockCount} low-stock, ${ev.kpis30d.slowMovingCount} slow-moving, ${ev.kpis30d.deadStockCandidateCount} dead-stock candidates (${formatINRSimple(ev.slowDeadCostLockup)} cost value locked).`;
}
