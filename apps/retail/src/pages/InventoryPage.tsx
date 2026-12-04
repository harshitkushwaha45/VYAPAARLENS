import { useEffect, useState, type FormEvent } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import { ArrowLeftRight, Boxes, History, Loader2, PlusCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface InventoryRow {
  id: string;
  store: { id: string; name: string; code: string; city: string };
  productVariantId: string;
  variantSku: string;
  variantName: string;
  productName: string;
  categoryName: string | null;
  openingStock: number;
  currentStock: number;
  reorderThreshold: number;
  isLowStock: boolean;
  unitCost: number | null;
  unitPrice: number;
  costValue: number | null;
  retailValue: number;
  lastReceivedAt: string | null;
  lastSoldAt: string | null;
}

interface MovementRow {
  id: string;
  previousQuantity: number;
  changeQuantity: number;
  newQuantity: number;
  reason: string;
  notes: string | null;
  createdAt: string;
  store: { name: string; code: string };
  productVariant: { sku: string; variantName: string; product: { name: string } };
  user: { fullName: string } | null;
}

export function InventoryPage() {
  const { can } = useAuth();
  const canWrite = can('inventory:write');

  const [tab, setTab] = useState<'stock' | 'ledger'>('stock');
  const [storeId, setStoreId] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stores, setStores] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [variants, setVariants] = useState<Array<{ id: string; sku: string; label: string }>>([]);
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [summary, setSummary] = useState<{
    totalUnits: number;
    totalCostValue: number;
    totalRetailValue: number;
    lowStockCount: number;
  } | null>(null);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdjust, setShowAdjust] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    storeId: '',
    productVariantId: '',
    reason: 'STOCK_RECEIVED',
    quantity: 10,
    reorderThreshold: 5,
    notes: '',
  });

  const [showTransfer, setShowTransfer] = useState(false);
  const [transferForm, setTransferForm] = useState({
    fromStoreId: '',
    toStoreId: '',
    productVariantId: '',
    quantity: 1,
    notes: '',
  });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [invRes, movRes, storeRes, prodRes] = await Promise.all([
        api.get('/inventory', {
          params: {
            ...(storeId ? { storeId } : {}),
            ...(lowStockOnly ? { lowStockOnly: 'true' } : {}),
          },
        }),
        api.get('/inventory/movements', { params: storeId ? { storeId } : {} }),
        api.get('/business/stores'),
        api.get('/catalog/products'),
      ]);

      setItems(invRes.data.data.items || []);
      setSummary(invRes.data.data.summary);
      setMovements(movRes.data.data || []);

      const stList = storeRes.data.data || [];
      setStores(stList);

      const vList: Array<{ id: string; sku: string; label: string }> = [];
      for (const p of prodRes.data.data || []) {
        for (const v of p.variants || []) {
          vList.push({ id: v.id, sku: v.sku, label: `${p.name} — ${v.variantName} (${v.sku})` });
        }
      }
      setVariants(vList);

      if (stList.length > 0) {
        setAdjustForm((f) => ({ ...f, storeId: f.storeId || stList[0].id }));
        setTransferForm((f) => ({
          ...f,
          fromStoreId: f.fromStoreId || stList[0].id,
          toStoreId: f.toStoreId || stList[1]?.id || stList[0].id,
        }));
      }
      if (vList.length > 0) {
        setAdjustForm((f) => ({ ...f, productVariantId: f.productVariantId || vList[0].id }));
        setTransferForm((f) => ({ ...f, productVariantId: f.productVariantId || vList[0].id }));
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, lowStockOnly]);

  async function submitAdjustment(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/inventory/adjust', {
        ...adjustForm,
        quantity: Number(adjustForm.quantity),
        reorderThreshold: Number(adjustForm.reorderThreshold),
      });
      setShowAdjust(false);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function submitTransfer(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/inventory/transfer', {
        ...transferForm,
        quantity: Number(transferForm.quantity),
      });
      setShowTransfer(false);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Inventory &amp; Movement Ledger</h1>
          <p className="text-sm text-slate-600">
            Transactional stock control across stores. Every stock change writes an immutable ledger entry.
          </p>
        </div>

        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowAdjust(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <PlusCircle className="h-4 w-4" /> Adjust / Receive Stock
            </button>
            {stores.length > 1 && (
              <button
                type="button"
                onClick={() => setShowTransfer(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <ArrowLeftRight className="h-4 w-4" /> Transfer Between Stores
              </button>
            )}
          </div>
        )}
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {/* Valuation Summary */}
      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Stock Units</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{summary.totalUnits}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Purchase-Cost Value</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {formatINR(summary.totalCostValue)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Potential Retail Value</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
              {formatINR(summary.totalRetailValue)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Low-Stock Alerts</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600 tabular-nums">
              {summary.lowStockCount}
            </p>
          </div>
        </div>
      )}

      {/* Tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'stock' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <Boxes className="h-4 w-4" /> Store Stock ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'ledger' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <History className="h-4 w-4" /> Movement Ledger ({movements.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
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

          {tab === 'stock' && (
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              Low-stock only
            </label>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
        </div>
      ) : tab === 'stock' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">Store</th>
                <th className="p-3">Product / Variant</th>
                <th className="p-3">SKU</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Reorder</th>
                <th className="p-3">Cost Value</th>
                <th className="p-3">Retail Value</th>
                <th className="p-3">Last Sold</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No inventory records found. Adjust stock or import your stock sheet.
                  </td>
                </tr>
              ) : (
                items.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-medium text-slate-800">{r.store.name}</td>
                    <td className="p-3">
                      <p className="font-semibold text-slate-900">{r.productName}</p>
                      <p className="text-slate-500">{r.variantName}</p>
                    </td>
                    <td className="p-3 font-mono">{r.variantSku}</td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold tabular-nums ${
                          r.isLowStock ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {r.currentStock}
                      </span>
                    </td>
                    <td className="p-3 tabular-nums">{r.reorderThreshold}</td>
                    <td className="p-3 tabular-nums">
                      {r.costValue !== null ? formatINR(r.costValue) : 'N/A'}
                    </td>
                    <td className="p-3 tabular-nums font-semibold">{formatINR(r.retailValue)}</td>
                    <td className="p-3 text-slate-500">
                      {r.lastSoldAt ? new Date(r.lastSoldAt).toLocaleDateString('en-IN') : 'Never'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Store</th>
                <th className="p-3">Variant</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Prev → New</th>
                <th className="p-3">Delta</th>
                <th className="p-3">User / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="p-3 text-slate-500">
                    {new Date(m.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="p-3 font-medium">{m.store.name}</td>
                  <td className="p-3">
                    <span className="font-semibold">{m.productVariant.product.name}</span>{' '}
                    <span className="text-slate-500">({m.productVariant.variantName})</span>
                  </td>
                  <td className="p-3">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold">
                      {m.reason}
                    </span>
                  </td>
                  <td className="p-3 tabular-nums">
                    {m.previousQuantity} → <strong>{m.newQuantity}</strong>
                  </td>
                  <td
                    className={`p-3 font-bold tabular-nums ${
                      m.changeQuantity >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.changeQuantity > 0 ? `+${m.changeQuantity}` : m.changeQuantity}
                  </td>
                  <td className="p-3 text-slate-600">
                    {m.user?.fullName || 'System'} {m.notes ? `— ${m.notes}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {showAdjust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitAdjustment} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Adjust / Receive Stock</h3>
            <select
              required
              value={adjustForm.storeId}
              onChange={(e) => setAdjustForm({ ...adjustForm, storeId: e.target.value })}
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
              value={adjustForm.productVariantId}
              onChange={(e) => setAdjustForm({ ...adjustForm, productVariantId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <select
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="OPENING_STOCK">Opening Stock (+)</option>
              <option value="STOCK_RECEIVED">Stock Received (+)</option>
              <option value="RETURN_IN">Customer Return (+)</option>
              <option value="ADJUSTMENT_ADD">Manual Adjustment Add (+)</option>
              <option value="DAMAGED">Damaged / Shrinkage (-)</option>
              <option value="ADJUSTMENT_SUB">Manual Adjustment Subtract (-)</option>
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-600">Quantity</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-600">Reorder Threshold</label>
                <input
                  type="number"
                  min={0}
                  value={adjustForm.reorderThreshold}
                  onChange={(e) =>
                    setAdjustForm({ ...adjustForm, reorderThreshold: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <input
              type="text"
              placeholder="Audit notes (optional)"
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdjust(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Commit Stock Movement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inter-store Transfer Modal */}
      {showTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitTransfer} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Transfer Stock Between Outlets</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-600">From Store</label>
                <select
                  value={transferForm.fromStoreId}
                  onChange={(e) => setTransferForm({ ...transferForm, fromStoreId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-600">To Store</label>
                <select
                  value={transferForm.toStoreId}
                  onChange={(e) => setTransferForm({ ...transferForm, toStoreId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <select
              value={transferForm.productVariantId}
              onChange={(e) =>
                setTransferForm({ ...transferForm, productVariantId: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              required
              placeholder="Quantity to transfer"
              value={transferForm.quantity}
              onChange={(e) =>
                setTransferForm({ ...transferForm, quantity: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Transfer note"
              value={transferForm.notes}
              onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTransfer(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Transfer Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
