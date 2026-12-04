import { useEffect, useState, type FormEvent } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import { Download, FileText, Loader2, Plus, Receipt } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, API_BASE_URL, extractErrorMessage, getStoredTokens } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface SaleRecord {
  id: string;
  invoiceNumber: string;
  soldAt: string;
  totalAmount: number;
  paymentMethod: string;
  channel: string;
  store: { id: string; name: string; code: string };
  customer: { name: string; mobile: string } | null;
  items: Array<{
    id: string;
    quantity: number;
    lineTotal: number;
    product: { name: string };
    productVariant: { sku: string; variantName: string };
  }>;
}

export function SalesAnalyticsPage() {
  const { can } = useAuth();
  const canWrite = can('sales:write');
  const canExport = can('reports:export');

  const [preset, setPreset] = useState('30d');
  const [storeId, setStoreId] = useState('');
  const [stores, setStores] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [variants, setVariants] = useState<Array<{ id: string; label: string; price: number }>>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; name: string; mobile: string }>>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [analytics, setAnalytics] = useState<{
    kpis: {
      periodRevenue: number;
      totalTransactions: number;
      unitsSold: number;
      averageTransactionValue: number;
      grossProfit: number | null;
      grossMarginPercent: number | null;
    };
    charts: {
      storeSales: Array<{ storeName: string; revenue: number; transactions: number }>;
      topProducts: Array<{ name: string; sku: string; revenue: number; unitsSold: number }>;
    };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showNewSale, setShowNewSale] = useState(false);
  const [saleForm, setSaleForm] = useState({
    storeId: '',
    customerId: '',
    invoiceNumber: '',
    paymentMethod: 'UPI',
    productVariantId: '',
    quantity: 1,
    unitPrice: 0,
  });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [salesRes, dashRes, storeRes, prodRes, custRes] = await Promise.all([
        api.get('/sales', { params: storeId ? { storeId } : {} }),
        api.get('/analytics/dashboard', { params: { preset, ...(storeId ? { storeId } : {}) } }),
        api.get('/business/stores'),
        api.get('/catalog/products'),
        api.get('/crm/customers').catch(() => ({ data: { data: [] } })),
      ]);

      setSales(salesRes.data.data || []);
      setAnalytics(dashRes.data.data);

      const st = storeRes.data.data || [];
      setStores(st);
      setCustomers(custRes.data.data || []);

      const vList: Array<{ id: string; label: string; price: number }> = [];
      for (const p of prodRes.data.data || []) {
        for (const v of p.variants || []) {
          vList.push({
            id: v.id,
            label: `${p.name} — ${v.variantName} (${v.sku})`,
            price: v.sellingPrice ?? p.sellingPrice,
          });
        }
      }
      setVariants(vList);

      setSaleForm((prev) => ({
        ...prev,
        storeId: prev.storeId || st[0]?.id || '',
        productVariantId: prev.productVariantId || vList[0]?.id || '',
        unitPrice: prev.unitPrice || vList[0]?.price || 0,
      }));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, storeId]);

  async function handleExport(format: 'csv' | 'pdf') {
    setError(null);
    const { accessToken, activeBusinessId } = getStoredTokens();
    const qs = new URLSearchParams({ preset, ...(storeId ? { storeId } : {}) });
    const res = await fetch(`${API_BASE_URL}/analytics/export/${format}?${qs.toString()}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(activeBusinessId ? { 'x-business-id': activeBusinessId } : {}),
      },
    });
    if (!res.ok) {
      setError(`Report export failed (HTTP ${res.status}).`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyapaarlens-report.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCreateSale(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/sales', {
        storeId: saleForm.storeId,
        customerId: saleForm.customerId || undefined,
        invoiceNumber: saleForm.invoiceNumber || undefined,
        paymentMethod: saleForm.paymentMethod,
        items: [
          {
            productVariantId: saleForm.productVariantId,
            quantity: Number(saleForm.quantity),
            unitPrice: Number(saleForm.unitPrice) || undefined,
          },
        ],
      });
      setShowNewSale(false);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sales Analytics &amp; Reports</h1>
          <p className="text-sm text-slate-600">
            Track revenue, average bill value, store-wise sales, and export CSV/PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canExport && (
            <>
              <button
                type="button"
                onClick={() => handleExport('csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport('pdf')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <FileText className="h-4 w-4" /> Export PDF
              </button>
            </>
          )}
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowNewSale(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Record Sale
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <select
          value={storeId}
          onChange={(e) => setStoreId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        >
          <option value="">All Outlets</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>

        {['today', 'yesterday', '7d', '30d', '90d'].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPreset(p)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
              preset === p ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {loading && !analytics ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
        </div>
      ) : (
        <>
          {analytics && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Period Revenue</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  {formatINR(analytics.kpis.periodRevenue)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Avg. Transaction Value</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  {formatINR(analytics.kpis.averageTransactionValue)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Bills / Units Sold</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums">
                  {analytics.kpis.totalTransactions} / {analytics.kpis.unitsSold}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Verified Gross Profit</p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {analytics.kpis.grossProfit !== null
                    ? formatINR(analytics.kpis.grossProfit)
                    : 'Cost Needed'}
                </p>
              </div>
            </div>
          )}

          {analytics && analytics.charts.storeSales.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900">Store-Wise Sales Comparison</h2>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.storeSales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="storeName" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                    <Bar dataKey="revenue" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Sales Register */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-blue-700" />
              Recent Sales Invoices ({sales.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Invoice</th>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Store</th>
                    <th className="py-2 pr-4">Items</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Payment / Source</th>
                    <th className="py-2">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-500">
                        No sales recorded yet.
                      </td>
                    </tr>
                  ) : (
                    sales.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-4 font-mono font-bold">{s.invoiceNumber}</td>
                        <td className="py-2.5 pr-4 text-slate-500">
                          {new Date(s.soldAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2.5 pr-4">{s.store.name}</td>
                        <td className="py-2.5 pr-4">
                          {s.items.map((it) => `${it.product.name} (${it.quantity})`).join(', ')}
                        </td>
                        <td className="py-2.5 pr-4">{s.customer?.name || 'Walk-in'}</td>
                        <td className="py-2.5 pr-4">
                          {s.paymentMethod} • <span className="text-slate-500">{s.channel}</span>
                        </td>
                        <td className="py-2.5 font-bold tabular-nums">{formatINR(s.totalAmount)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* New POS Sale Modal */}
      {showNewSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateSale} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Record POS Sale</h3>
            <select
              required
              value={saleForm.storeId}
              onChange={(e) => setSaleForm({ ...saleForm, storeId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            <select
              required
              value={saleForm.productVariantId}
              onChange={(e) => {
                const chosen = variants.find((v) => v.id === e.target.value);
                setSaleForm({
                  ...saleForm,
                  productVariantId: e.target.value,
                  unitPrice: chosen?.price || 0,
                });
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-600">Quantity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={saleForm.quantity}
                  onChange={(e) => setSaleForm({ ...saleForm, quantity: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-600">Unit Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={saleForm.unitPrice}
                  onChange={(e) => setSaleForm({ ...saleForm, unitPrice: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={saleForm.paymentMethod}
                onChange={(e) => setSaleForm({ ...saleForm, paymentMethod: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
              </select>
              <select
                value={saleForm.customerId}
                onChange={(e) => setSaleForm({ ...saleForm, customerId: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.mobile})
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Invoice # (leave blank to auto-generate)"
              value={saleForm.invoiceNumber}
              onChange={(e) => setSaleForm({ ...saleForm, invoiceNumber: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewSale(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Complete Sale
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
