import { useEffect, useState } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface IntelOverview {
  thresholds: {
    slowMovingDays: number;
    deadStockDays: number;
    marginFloorPercent: number;
  };
  totals: {
    totalSkus: number;
    totalUnits: number;
    purchaseCostValue: number;
    potentialRetailValue: number;
    lowStockCount: number;
    slowMovingCount: number;
    deadStockCandidateCount: number;
    deadStockCostLockup: number;
  };
  ageingBuckets: Array<{
    bucket: string;
    skuCount: number;
    units: number;
    costValue: number;
    retailValue: number;
  }>;
  items: Array<{
    inventoryId: string;
    storeName: string;
    productName: string;
    variantName: string;
    variantSku: string;
    currentStock: number;
    reorderThreshold: number;
    unitCost: number | null;
    unitPrice: number;
    costValue: number | null;
    retailValue: number;
    grossMarginPct: number | null;
    unitsSold30d: number;
    unitsSold90d: number;
    stockCoverDays: number | null;
    stockCoverAssumption: string;
    actualStockAgeDays: number | null;
    daysSinceLastSale: number | null;
    ageingBucket: string;
    ageingBasis: 'RECEIPT_DATE' | 'UNAVAILABLE';
    healthLabel: string;
    healthRationale: string;
  }>;
}

interface RecommendationItem {
  id: string;
  actionType: string;
  currentStock: number;
  costValue: number | null;
  retailValue: number;
  suggestedDiscountPct: number | null;
  suggestedPrice: number | null;
  marginFloorPct: number;
  belowMarginFloor: boolean;
  estimatedRecoveryMin: number;
  estimatedRecoveryMax: number;
  rationale: string;
  status: string;
  product: { name: string; sku: string; sellingPrice: string };
  productVariant: { sku: string; variantName: string } | null;
}

export function IntelligencePage() {
  const { can } = useAuth();
  const canApprove = can('deadstock:approve');

  const [overview, setOverview] = useState<IntelOverview | null>(null);
  const [recs, setRecs] = useState<RecommendationItem[]>([]);
  const [healthFilter, setHealthFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, recRes] = await Promise.all([
        api.get('/intelligence/overview'),
        api.get('/intelligence/recommendations'),
      ]);
      setOverview(ovRes.data.data);
      setRecs(recRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleGenerateCopilot() {
    setGenerating(true);
    setError(null);
    try {
      await api.post('/intelligence/recommendations/generate');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  async function decideRecommendation(
    rec: RecommendationItem,
    decision: 'APPROVED' | 'REJECTED',
    applyPrice: boolean
  ) {
    setError(null);
    try {
      await api.post(`/intelligence/recommendations/${rec.id}/decision`, {
        decision,
        confirmBelowMarginOverride: rec.belowMarginFloor,
        applyApprovedPrice: applyPrice,
      });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  if (loading && !overview) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
      </div>
    );
  }

  const filteredItems = (overview?.items || []).filter((i) =>
    healthFilter ? i.healthLabel === healthFilter : true
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Inventory Intelligence &amp; Dead Stock Recovery Copilot
          </h1>
          <p className="text-sm text-slate-600">
            SQL-calculated velocity, stock ageing, stock cover assumptions, and margin-safe recovery plans.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateCopilot}
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Generate Dead Stock Recovery Plan
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {/* Summary & Thresholds */}
      {overview && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Purchase-Cost Inventory Value</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums">
              {formatINR(overview.totals.purchaseCostValue)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Potential Retail: {formatINR(overview.totals.potentialRetailValue)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Capital Tied in Slow / Dead Stock</p>
            <p className="mt-1 text-xl font-extrabold text-red-700 tabular-nums">
              {formatINR(overview.totals.deadStockCostLockup)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {overview.totals.deadStockCandidateCount} dead stock • {overview.totals.slowMovingCount} slow
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Low-Stock Variants</p>
            <p className="mt-1 text-xl font-extrabold text-amber-600 tabular-nums">
              {overview.totals.lowStockCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">At or below reorder threshold</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Configured Safeguards</p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              Margin Floor: {overview.thresholds.marginFloorPercent}%
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Slow ≥ {overview.thresholds.slowMovingDays}d • Dead ≥ {overview.thresholds.deadStockDays}d
            </p>
          </div>
        </div>
      )}

      {/* Ageing Buckets */}
      {overview && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-900">Stock Ageing Buckets</h2>
            <span className="text-[11px] text-slate-500">
              Actual stock age is computed strictly from receipt dates; items without receipt dates are grouped separately.
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {overview.ageingBuckets.map((b) => (
              <div key={b.bucket} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">{b.bucket}</p>
                <p className="mt-1 text-lg font-extrabold tabular-nums">{b.units} units</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Cost: {formatINR(b.costValue)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Dead Stock Recovery Copilot */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-6 w-6 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-bold text-slate-900">Dead Stock Recovery Copilot</h2>
            <p className="text-xs text-slate-600">
              Estimated recovery ranges are analytical projections — not guaranteed outcomes. Selling prices are never altered without explicit owner approval.
            </p>
          </div>
        </div>

        {recs.length === 0 ? (
          <p className="text-xs text-slate-600">
            No recovery recommendations generated yet. Click &quot;Generate Dead Stock Recovery Plan&quot; above to analyse slow-moving and dead-stock items.
          </p>
        ) : (
          <div className="space-y-3">
            {recs.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                      {r.actionType.replace(/_/g, ' ')}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {r.product.name} ({r.productVariant?.variantName || r.product.sku})
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.status === 'PENDING_APPROVAL'
                          ? 'bg-amber-100 text-amber-800'
                          : r.status === 'REJECTED'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {r.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{r.rationale}</p>
                  <p className="text-xs text-slate-700 tabular-nums">
                    Stock: <strong>{r.currentStock}</strong> • Cost Tied:{' '}
                    <strong>{r.costValue !== null ? formatINR(r.costValue) : 'N/A'}</strong> •
                    Suggested Price: <strong>{r.suggestedPrice !== null ? formatINR(r.suggestedPrice) : 'Keep Price'}</strong>
                    {r.suggestedDiscountPct ? ` (${r.suggestedDiscountPct}% off)` : ''} • Est. Recovery Range:{' '}
                    <strong className="text-emerald-700">
                      {formatINR(r.estimatedRecoveryMin)} – {formatINR(r.estimatedRecoveryMax)}
                    </strong>
                  </p>
                  {r.belowMarginFloor && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" /> Below {r.marginFloorPct}% margin floor — explicit owner override required
                    </p>
                  )}
                </div>

                {canApprove && r.status === 'PENDING_APPROVAL' && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => decideRecommendation(r, 'APPROVED', false)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve Plan
                    </button>
                    {r.suggestedPrice !== null && (
                      <button
                        type="button"
                        onClick={() => decideRecommendation(r, 'APPROVED', true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        Approve &amp; Apply Price
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => decideRecommendation(r, 'REJECTED', false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Item-Level Intelligence Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900">Variant Velocity &amp; Health Matrix</h2>
          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">All Classifications</option>
            <option value="DEAD_STOCK_CANDIDATE">Dead Stock Candidate</option>
            <option value="SLOW_MOVING">Slow Moving</option>
            <option value="NEEDS_ATTENTION">Needs Attention</option>
            <option value="MONITOR">Monitor</option>
            <option value="HEALTHY">Healthy</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Product / Variant</th>
                <th className="py-2 pr-3">Store</th>
                <th className="py-2 pr-3">Stock</th>
                <th className="py-2 pr-3">30d / 90d Sold</th>
                <th className="py-2 pr-3">Stock Cover</th>
                <th className="py-2 pr-3">Last Sale / Age</th>
                <th className="py-2 pr-3">Health Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.map((i) => (
                <tr key={i.inventoryId}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900">{i.productName}</p>
                    <p className="text-slate-500">
                      {i.variantName} • <span className="font-mono">{i.variantSku}</span>
                    </p>
                  </td>
                  <td className="py-2.5 pr-3">{i.storeName}</td>
                  <td className="py-2.5 pr-3 font-bold tabular-nums">{i.currentStock}</td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {i.unitsSold30d} / {i.unitsSold90d}
                  </td>
                  <td className="py-2.5 pr-3" title={i.stockCoverAssumption}>
                    {i.stockCoverDays !== null ? `${i.stockCoverDays} days` : 'No recent velocity'}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    <div>
                      Last sale: {i.daysSinceLastSale !== null ? `${i.daysSinceLastSale}d ago` : 'Never'}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {i.ageingBasis === 'RECEIPT_DATE'
                        ? `Stock age: ${i.actualStockAgeDays}d (${i.ageingBucket})`
                        : 'Receipt date unavailable'}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        i.healthLabel === 'DEAD_STOCK_CANDIDATE'
                          ? 'bg-red-100 text-red-700'
                          : i.healthLabel === 'SLOW_MOVING'
                            ? 'bg-amber-100 text-amber-800'
                            : i.healthLabel === 'HEALTHY'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {i.healthLabel.replace(/_/g, ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
