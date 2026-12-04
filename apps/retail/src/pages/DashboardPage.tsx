import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatINR, formatNumberIN } from '@vyapaarlens/shared';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  FileSpreadsheet,
  IndianRupee,
  Loader2,
  PackageCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, extractErrorMessage } from '../lib/api';

interface DashboardData {
  hasData: boolean;
  window: { label: string; start: string; end: string };
  kpis: {
    todayRevenue: number;
    yesterdayRevenue: number;
    monthlyRevenue: number;
    periodRevenue: number;
    previousPeriodRevenue: number;
    revenueChangePct: number | null;
    totalTransactions: number;
    unitsSold: number;
    averageTransactionValue: number;
    grossProfit: number | null;
    grossMarginPercent: number | null;
    costCoveragePercent: number;
    inventoryQuantity: number;
    inventoryCostValue: number;
    inventoryRetailValue: number;
    lowStockCount: number;
    slowMovingCount: number;
    deadStockCandidateCount: number;
  };
  financialDefinitions: {
    revenueDefinition: string;
    grossProfitNote: string;
    netProfitNote: string;
  };
  charts: {
    dailySales: Array<{ date: string; revenue: number; transactions: number; units: number }>;
    monthlyRevenue: Array<{ month: string; revenue: number }>;
    topProducts: Array<{ name: string; sku: string; revenue: number; unitsSold: number }>;
    categoryPerformance: Array<{ category: string; revenue: number; unitsSold: number }>;
    storeSales: Array<{ storeName: string; revenue: number; transactions: number }>;
    ageingBuckets: Array<{ bucket: string; units: number; costValue: number; retailValue: number }>;
  };
  attentionProducts: Array<{
    productName: string;
    variantName: string;
    variantSku: string;
    storeName: string;
    currentStock: number;
    healthLabel: string;
    healthRationale: string;
  }>;
}

export function DashboardPage() {
  const [preset, setPreset] = useState('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [storeId, setStoreId] = useState('');
  const [stores, setStores] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get('/business/stores')
      .then((res) => setStores(res.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params: Record<string, string> = { preset };
        if (storeId) params.storeId = storeId;
        if (preset === 'custom' && fromDate && toDate) {
          params.from = fromDate;
          params.to = toDate;
        }
        const res = await api.get('/analytics/dashboard', { params });
        if (active) setData(res.data.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    if (preset === 'custom') {
      if (!fromDate || !toDate) return;
      if (fromDate > toDate) {
        setError('Custom start date cannot be later than end date.');
        return;
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [preset, fromDate, toDate, storeId]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
      </div>
    );
  }

  if (error) {
    return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>;
  }

  if (data && !data.hasData) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm max-w-2xl mx-auto">
        <FileSpreadsheet className="mx-auto h-12 w-12 text-blue-700" />
        <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
          No Business Data Uploaded Yet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          VyapaarLens never generates fabricated analytics. Add your products, opening inventory, or import your Excel/POS sales sheets to populate your real business dashboard.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/onboarding"
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Continue Setup Checklist
          </Link>
          <Link
            to="/imports"
            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Open CSV / Excel Import Centre
          </Link>
        </div>
      </div>
    );
  }

  const k = data!.kpis;

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Business Intelligence Dashboard</h1>
          <p className="text-xs text-slate-500">
            Showing verified database figures for: <strong>{data?.window.label}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
          >
            <option value="">All Outlets</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>

          {[
            { id: 'today', label: 'Today' },
            { id: 'yesterday', label: 'Yesterday' },
            { id: '7d', label: '7D' },
            { id: '30d', label: '30D' },
            { id: '90d', label: '90D' },
            { id: 'custom', label: 'Custom' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                if (p.id === 'custom' && (!fromDate || !toDate)) {
                  const end = new Date().toISOString().slice(0, 10);
                  const start = new Date(Date.now() - 29 * 86400_000).toISOString().slice(0, 10);
                  setFromDate(start);
                  setToDate(end);
                }
                setPreset(p.id);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                preset === p.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}

          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 text-xs"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Today / Yesterday Revenue</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatINR(k.todayRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Yesterday: {formatINR(k.yesterdayRevenue)} • Month: {formatINR(k.monthlyRevenue)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Period Revenue ({data?.window.label})</span>
            <ShoppingBag className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatINR(k.periodRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatNumberIN(k.totalTransactions)} bills • {formatNumberIN(k.unitsSold)} units
            {k.revenueChangePct !== null && ` • ${k.revenueChangePct > 0 ? '+' : ''}${k.revenueChangePct}% vs prev`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Inventory Valuation</span>
            <Boxes className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatINR(k.inventoryCostValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Purchase Cost • {formatNumberIN(k.inventoryQuantity)} units (Retail: {formatINR(k.inventoryRetailValue)})
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Gross Margin &amp; Stock Alerts</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {k.grossMarginPercent !== null ? `${k.grossMarginPercent}%` : 'Cost Needed'}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            <span className="text-red-600 font-semibold">{k.deadStockCandidateCount} dead stock</span> •{' '}
            <span className="text-amber-700 font-semibold">{k.slowMovingCount} slow</span> •{' '}
            <span>{k.lowStockCount} low stock</span>
          </p>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Daily Revenue Trend (INR)</h2>
          <div className="mt-4 h-64">
            {data!.charts.dailySales.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No sales recorded inside {data?.window.label}.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data!.charts.dailySales}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#1D4ED8"
                    fill="#DBEAFE"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Category Performance (Revenue)</h2>
          <div className="mt-4 h-64">
            {data!.charts.categoryPerformance.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                No category sales in selected period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data!.charts.categoryPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                  <Bar dataKey="revenue" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Ageing + Store Comparison */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Inventory Ageing Distribution (Units)</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data!.charts.ageingBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="units" fill="#D97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900">Actionable Business Insights</h2>
          <div className="mt-4 space-y-3">
            {data!.attentionProducts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                <PackageCheck className="h-5 w-5" />
                <span>All active inventory items are currently healthy!</span>
              </div>
            ) : (
              data!.attentionProducts.slice(0, 5).map((item) => (
                <div
                  key={`${item.storeName}-${item.variantSku}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {item.productName} ({item.variantName}) • {item.storeName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{item.healthRationale}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      item.healthLabel === 'DEAD_STOCK_CANDIDATE'
                        ? 'bg-red-100 text-red-700'
                        : item.healthLabel === 'SLOW_MOVING'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {item.healthLabel.replace(/_/g, ' ')}
                  </span>
                </div>
              ))
            )}
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Dead Stock Copilot <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/assistant"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <Sparkles className="h-3.5 w-3.5" /> Ask AI Insights Assistant
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Financial Methodology Footer */}
      <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 text-xs text-slate-600 space-y-1">
        <p className="font-semibold text-slate-800 flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
          Financial Calculation Definitions
        </p>
        <p>• {data?.financialDefinitions.revenueDefinition}</p>
        <p>• {data?.financialDefinitions.grossProfitNote}</p>
        <p>• {data?.financialDefinitions.netProfitNote}</p>
      </div>
    </div>
  );
}
