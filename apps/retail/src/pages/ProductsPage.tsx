import { useEffect, useState, type FormEvent } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import {
  Download,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { api, API_BASE_URL, extractErrorMessage, getStoredTokens } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface VariantItem {
  id: string;
  sku: string;
  variantName: string;
  size: string | null;
  color: string | null;
  purchaseCost: number | null;
  sellingPrice: number | null;
  status: string;
  totalStock: number;
}

interface ProductItem {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  description: string | null;
  purchaseCost: number | null;
  sellingPrice: number;
  mrp: number | null;
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  season: string | null;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  supplier: { id: string; name: string } | null;
  totalStock: number;
  variants: VariantItem[];
}

interface VariantDraft {
  sku: string;
  variantName: string;
  size: string;
  color: string;
  openingStock: number;
}

export function ProductsPage() {
  const { can } = useAuth();
  const canWrite = can('products:write');

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [stores, setStores] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    sku: '',
    barcode: '',
    categoryName: '',
    brandName: '',
    purchaseCost: '',
    sellingPrice: '',
    mrp: '',
    season: '',
    description: '',
    storeId: '',
  });
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([
    { sku: '', variantName: 'Black / M', size: 'M', color: 'Black', openingStock: 10 },
  ]);

  const [addVariantFor, setAddVariantFor] = useState<ProductItem | null>(null);
  const [newVariant, setNewVariant] = useState({
    sku: '',
    variantName: '',
    size: '',
    color: '',
    openingStock: 0,
    storeId: '',
  });

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, storeRes] = await Promise.all([
        api.get('/catalog/products', {
          params: {
            ...(search ? { q: search } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        }),
        api.get('/business/stores'),
      ]);
      setProducts(prodRes.data.data || []);
      const storeList = storeRes.data.data || [];
      setStores(storeList);
      if (storeList.length > 0 && !newProd.storeId) {
        setNewProd((prev) => ({ ...prev, storeId: storeList[0].id }));
        setNewVariant((prev) => ({ ...prev, storeId: storeList[0].id }));
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post('/catalog/products', {
        name: newProd.name,
        sku: newProd.sku,
        barcode: newProd.barcode || undefined,
        categoryName: newProd.categoryName || undefined,
        brandName: newProd.brandName || undefined,
        purchaseCost: newProd.purchaseCost ? Number(newProd.purchaseCost) : undefined,
        sellingPrice: Number(newProd.sellingPrice),
        mrp: newProd.mrp ? Number(newProd.mrp) : undefined,
        season: newProd.season || undefined,
        description: newProd.description || undefined,
        variants: variantDrafts.map((v, idx) => ({
          sku: v.sku || `${newProd.sku}-V${idx + 1}`,
          variantName: v.variantName,
          size: v.size || undefined,
          color: v.color || undefined,
          openingStock: Number(v.openingStock) || 0,
          storeId: newProd.storeId || undefined,
        })),
      });
      setShowCreate(false);
      setNewProd({
        name: '',
        sku: '',
        barcode: '',
        categoryName: '',
        brandName: '',
        purchaseCost: '',
        sellingPrice: '',
        mrp: '',
        season: '',
        description: '',
        storeId: stores[0]?.id || '',
      });
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddVariant(e: FormEvent) {
    e.preventDefault();
    if (!addVariantFor) return;
    setSaving(true);
    try {
      await api.post(`/catalog/products/${addVariantFor.id}/variants`, {
        sku: newVariant.sku,
        variantName: newVariant.variantName,
        size: newVariant.size || undefined,
        color: newVariant.color || undefined,
        openingStock: Number(newVariant.openingStock) || 0,
        storeId: newVariant.storeId || stores[0]?.id || undefined,
      });
      setAddVariantFor(null);
      setNewVariant({ sku: '', variantName: '', size: '', color: '', openingStock: 0, storeId: stores[0]?.id || '' });
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(product: ProductItem) {
    try {
      const next = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await api.patch(`/catalog/products/${product.id}`, { status: next });
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleExportCsv() {
    setError(null);
    const { accessToken, activeBusinessId } = getStoredTokens();
    const res = await fetch(`${API_BASE_URL}/catalog/products/export/csv`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(activeBusinessId ? { 'x-business-id': activeBusinessId } : {}),
      },
    });
    if (!res.ok) {
      setError(`Export failed (HTTP ${res.status}).`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vyapaarlens-products.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Products &amp; Variants</h1>
          <p className="text-sm text-slate-600">
            Manage products, sizes, colours, SKUs, purchase costs, and selling prices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" /> Add Product
            </button>
          )}
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {/* Create Product Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateProduct}
          className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">Add New Product &amp; Variants</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Product Name *"
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input
              type="text"
              required
              placeholder="Base SKU * (e.g. SHIRT-01)"
              value={newProd.sku}
              onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Barcode"
              value={newProd.barcode}
              onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <input
              type="text"
              placeholder="Category (e.g. Men Shirts)"
              value={newProd.categoryName}
              onChange={(e) => setNewProd({ ...newProd, categoryName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Brand"
              value={newProd.brandName}
              onChange={(e) => setNewProd({ ...newProd, brandName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Purchase Cost (₹)"
              value={newProd.purchaseCost}
              onChange={(e) => setNewProd({ ...newProd, purchaseCost: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder="Selling Price (₹) *"
              value={newProd.sellingPrice}
              onChange={(e) => setNewProd({ ...newProd, sellingPrice: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={newProd.storeId}
              onChange={(e) => setNewProd({ ...newProd, storeId: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Opening Stock Store...</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">
                Variants (Size / Colour / Opening Stock)
              </span>
              <button
                type="button"
                onClick={() =>
                  setVariantDrafts([
                    ...variantDrafts,
                    { sku: '', variantName: '', size: '', color: '', openingStock: 0 },
                  ])
                }
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                + Add Variant Row
              </button>
            </div>
            {variantDrafts.map((v, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Variant SKU"
                  value={v.sku}
                  onChange={(e) => {
                    const copy = [...variantDrafts];
                    copy[idx].sku = e.target.value;
                    setVariantDrafts(copy);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Variant Name *"
                  value={v.variantName}
                  onChange={(e) => {
                    const copy = [...variantDrafts];
                    copy[idx].variantName = e.target.value;
                    setVariantDrafts(copy);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Size (M, L, UK 9)"
                  value={v.size}
                  onChange={(e) => {
                    const copy = [...variantDrafts];
                    copy[idx].size = e.target.value;
                    setVariantDrafts(copy);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Color"
                  value={v.color}
                  onChange={(e) => {
                    const copy = [...variantDrafts];
                    copy[idx].color = e.target.value;
                    setVariantDrafts(copy);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Opening Stock"
                  value={v.openingStock}
                  onChange={(e) => {
                    const copy = [...variantDrafts];
                    copy[idx].openingStock = Number(e.target.value);
                    setVariantDrafts(copy);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                {variantDrafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setVariantDrafts(variantDrafts.filter((_, i) => i !== idx))}
                    className="text-red-600 p-1 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              {saving ? 'Saving...' : 'Create Product'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            placeholder="Search by product name, SKU, or variant..."
            className="w-full text-sm focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
        <button
          type="button"
          onClick={loadData}
          className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
        >
          Filter
        </button>
      </div>

      {/* Product List */}
      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 font-semibold text-slate-800">No products found</p>
          <p className="mt-1 text-xs text-slate-500">
            Click &quot;Add Product&quot; above or upload a spreadsheet via CSV / Excel Import.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {products.map((p) => (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{p.name}</h2>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                      {p.sku}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        p.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Category: {p.category?.name || 'Uncategorized'} • Brand: {p.brand?.name || '—'} •
                    Cost: {p.purchaseCost !== null ? formatINR(p.purchaseCost) : 'Not set'} •
                    Price: <strong className="text-slate-900">{formatINR(p.sellingPrice)}</strong> •
                    Total Stock: <strong className="text-slate-900">{p.totalStock}</strong>
                  </p>
                </div>

                {canWrite && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAddVariantFor(p);
                        setNewVariant({
                          sku: `${p.sku}-`,
                          variantName: '',
                          size: '',
                          color: '',
                          openingStock: 0,
                          storeId: stores[0]?.id || '',
                        });
                      }}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      + Variant
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(p)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Variant SKU</th>
                      <th className="py-2 pr-4">Variant</th>
                      <th className="py-2 pr-4">Size</th>
                      <th className="py-2 pr-4">Color</th>
                      <th className="py-2 pr-4">Cost</th>
                      <th className="py-2 pr-4">Price</th>
                      <th className="py-2 pr-4">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {p.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2 pr-4 font-mono text-slate-700">{v.sku}</td>
                        <td className="py-2 pr-4 font-medium text-slate-900">{v.variantName}</td>
                        <td className="py-2 pr-4 text-slate-600">{v.size || '—'}</td>
                        <td className="py-2 pr-4 text-slate-600">{v.color || '—'}</td>
                        <td className="py-2 pr-4 tabular-nums">
                          {v.purchaseCost !== null ? formatINR(v.purchaseCost) : '—'}
                        </td>
                        <td className="py-2 pr-4 tabular-nums font-semibold">
                          {formatINR(v.sellingPrice ?? p.sellingPrice)}
                        </td>
                        <td className="py-2 pr-4 tabular-nums font-bold">{v.totalStock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Variant Modal */}
      {addVariantFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddVariant}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold">Add Variant to {addVariantFor.name}</h3>
            <input
              type="text"
              required
              placeholder="Variant SKU *"
              value={newVariant.sku}
              onChange={(e) => setNewVariant({ ...newVariant, sku: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Variant Name * (e.g. Blue / L)"
              value={newVariant.variantName}
              onChange={(e) => setNewVariant({ ...newVariant, variantName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Size"
                value={newVariant.size}
                onChange={(e) => setNewVariant({ ...newVariant, size: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Color"
                value={newVariant.color}
                onChange={(e) => setNewVariant({ ...newVariant, color: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newVariant.storeId}
                onChange={(e) => setNewVariant({ ...newVariant, storeId: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0}
                placeholder="Opening Stock"
                value={newVariant.openingStock}
                onChange={(e) =>
                  setNewVariant({ ...newVariant, openingStock: Number(e.target.value) })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddVariantFor(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Variant
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
