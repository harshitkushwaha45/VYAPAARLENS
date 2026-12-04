import { Router } from 'express';
import PDFDocument from 'pdfkit';
import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requireBusinessContext,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  computeBusinessAnalytics,
  type DatePreset,
} from '../services/analytics/salesAnalytics.js';

const router = Router();
router.use(requireAuth, requireBusinessContext);

function parseFilter(query: Record<string, unknown>) {
  return {
    preset: (typeof query.preset === 'string' ? query.preset : '30d') as DatePreset,
    from: typeof query.from === 'string' ? query.from : undefined,
    to: typeof query.to === 'string' ? query.to : undefined,
    storeId: typeof query.storeId === 'string' && query.storeId ? query.storeId : undefined,
    categoryId:
      typeof query.categoryId === 'string' && query.categoryId ? query.categoryId : undefined,
    productId:
      typeof query.productId === 'string' && query.productId ? query.productId : undefined,
  };
}

router.get(
  '/dashboard',
  requirePermission('analytics:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const filter = parseFilter(req.query);
    const data = await computeBusinessAnalytics(req.auth!.businessId!, filter);
    res.json({ success: true, data });
  })
);

router.get(
  '/reports',
  requirePermission('analytics:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const reports = await prisma.businessReport.findMany({
      where: { businessId: req.auth!.businessId! },
      include: { generatedBy: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    res.json({ success: true, data: reports });
  })
);

router.get(
  '/export/csv',
  requirePermission('reports:export'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const filter = parseFilter(req.query);
    const analytics = await computeBusinessAnalytics(businessId, filter);

    await prisma.businessReport.create({
      data: {
        businessId,
        generatedByUserId: req.auth!.userId,
        reportType: 'SALES_AND_INVENTORY_SUMMARY',
        title: `Business Performance Report (${analytics.window.label})`,
        filtersJson: filter as object,
        summaryJson: analytics.kpis as object,
        format: 'CSV',
      },
    });

    const lines: string[] = [
      `VyapaarLens Business Report,"${req.auth!.businessName || 'Business'}","Window: ${analytics.window.label}"`,
      '',
      'KPI Metric,Value',
      `Period Revenue (INR),${analytics.kpis.periodRevenue}`,
      `Today Revenue (INR),${analytics.kpis.todayRevenue}`,
      `Yesterday Revenue (INR),${analytics.kpis.yesterdayRevenue}`,
      `Monthly Revenue (INR),${analytics.kpis.monthlyRevenue}`,
      `Total Transactions,${analytics.kpis.totalTransactions}`,
      `Units Sold,${analytics.kpis.unitsSold}`,
      `Average Transaction Value (INR),${analytics.kpis.averageTransactionValue}`,
      `Gross Profit (INR),${analytics.kpis.grossProfit ?? 'N/A (missing cost data)'}`,
      `Gross Margin (%),${analytics.kpis.grossMarginPercent ?? 'N/A'}`,
      `Inventory Units,${analytics.kpis.inventoryQuantity}`,
      `Inventory Cost Value (INR),${analytics.kpis.inventoryCostValue}`,
      `Potential Retail Value (INR),${analytics.kpis.inventoryRetailValue}`,
      `Low Stock Items,${analytics.kpis.lowStockCount}`,
      `Slow Moving Items,${analytics.kpis.slowMovingCount}`,
      `Dead Stock Candidates,${analytics.kpis.deadStockCandidateCount}`,
      '',
      'Top Products,SKU,Category,Units Sold,Revenue (INR),Gross Margin (%)',
      ...analytics.charts.topProducts.map(
        (p) =>
          `"${p.name.replace(/"/g, '""')}","${p.sku}","${p.category}",${p.unitsSold},${p.revenue},${p.grossMarginPct ?? 'N/A'}`
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="vyapaarlens-business-report.csv"');
    res.send(lines.join('\n'));
  })
);

router.get(
  '/export/pdf',
  requirePermission('reports:export'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const filter = parseFilter(req.query);
    const analytics = await computeBusinessAnalytics(businessId, filter);

    await prisma.businessReport.create({
      data: {
        businessId,
        generatedByUserId: req.auth!.userId,
        reportType: 'SALES_AND_INVENTORY_SUMMARY',
        title: `Executive PDF Report (${analytics.window.label})`,
        filtersJson: filter as object,
        summaryJson: analytics.kpis as object,
        format: 'PDF',
      },
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="vyapaarlens-executive-report.pdf"');

    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    doc.pipe(res);

    doc.fontSize(20).fillColor('#0F172A').text('VyapaarLens Retail — Business Intelligence Report');
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(
        `Business: ${req.auth!.businessName || 'Tenant'} | Period: ${analytics.window.label} | Generated: ${new Date().toLocaleDateString('en-IN')}`
      );
    doc.moveDown(1.2);

    doc.fontSize(13).fillColor('#1D4ED8').text('1. Executive KPIs');
    doc.moveDown(0.4);
    const k = analytics.kpis;
    const rows: Array<[string, string]> = [
      ['Period Revenue', `INR ${k.periodRevenue.toLocaleString('en-IN')}`],
      ['Today Revenue / Yesterday Revenue', `INR ${k.todayRevenue.toLocaleString('en-IN')} / INR ${k.yesterdayRevenue.toLocaleString('en-IN')}`],
      ['Monthly Revenue', `INR ${k.monthlyRevenue.toLocaleString('en-IN')}`],
      ['Transactions / Units Sold', `${k.totalTransactions} bills / ${k.unitsSold} units`],
      ['Average Transaction Value', `INR ${k.averageTransactionValue.toLocaleString('en-IN')}`],
      [
        'Verified Gross Profit & Margin',
        k.grossProfit !== null
          ? `INR ${k.grossProfit.toLocaleString('en-IN')} (${k.grossMarginPercent}% over ${k.costCoveragePercent}% cost-covered sales)`
          : 'Cost data unavailable',
      ],
      ['Inventory Units On Hand', `${k.inventoryQuantity} units`],
      ['Purchase-Cost Inventory Value', `INR ${k.inventoryCostValue.toLocaleString('en-IN')}`],
      ['Potential Retail Selling Value', `INR ${k.inventoryRetailValue.toLocaleString('en-IN')}`],
      ['Alerts (Low / Slow / Dead Stock)', `${k.lowStockCount} low / ${k.slowMovingCount} slow / ${k.deadStockCandidateCount} dead stock`],
    ];

    doc.fontSize(10).fillColor('#0F172A');
    for (const [labelText, val] of rows) {
      doc.text(`${labelText}: ${val}`);
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor('#1D4ED8').text('2. Top Product Performance');
    doc.moveDown(0.4);
    doc.fontSize(9.5).fillColor('#0F172A');
    if (analytics.charts.topProducts.length === 0) {
      doc.text('No product sales recorded in the selected date window.');
    } else {
      for (const p of analytics.charts.topProducts.slice(0, 10)) {
        doc.text(
          `- ${p.name} (${p.sku}) | Sold: ${p.unitsSold} units | Revenue: INR ${p.revenue.toLocaleString('en-IN')}`
        );
      }
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor('#1D4ED8').text('3. Store Performance');
    doc.moveDown(0.4);
    doc.fontSize(9.5).fillColor('#0F172A');
    if (analytics.charts.storeSales.length === 0) {
      doc.text('No store sales recorded in the selected date window.');
    } else {
      for (const s of analytics.charts.storeSales) {
        doc.text(
          `- ${s.storeName} (${s.storeCode}): INR ${s.revenue.toLocaleString('en-IN')} across ${s.transactions} bills (${s.unitsSold} units)`
        );
      }
    }

    doc.moveDown(1.2);
    doc.fontSize(8.5).fillColor('#64748B').text('Financial Methodology Notes:');
    doc.text(`• ${analytics.financialDefinitions.revenueDefinition}`);
    doc.text(`• ${analytics.financialDefinitions.grossProfitNote}`);
    doc.text(`• ${analytics.financialDefinitions.netProfitNote}`);

    doc.end();
  })
);

export default router;
