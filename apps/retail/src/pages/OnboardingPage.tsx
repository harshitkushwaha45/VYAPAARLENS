import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Store, ArrowRight, Loader2 } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface Readiness {
  hasStores: boolean;
  hasProducts: boolean;
  hasInventory: boolean;
  hasSales: boolean;
  counts: {
    stores: number;
    products: number;
    inventoryRecords: number;
    sales: number;
  };
}

export function OnboardingPage() {
  const { activeBusiness, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [storeForm, setStoreForm] = useState({
    name: '',
    code: 'MAIN-01',
    city: activeBusiness?.city || '',
    address: '',
  });
  const [savingStore, setSavingStore] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadStatus() {
    try {
      const res = await api.get('/business');
      setReadiness(res.data.data.readiness);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleCreateFirstStore(e: FormEvent) {
    e.preventDefault();
    setSavingStore(true);
    setError(null);
    try {
      await api.post('/business/stores', { ...storeForm, isPrimary: true });
      await loadStatus();
      await refreshMe();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSavingStore(false);
    }
  }

  async function handleFinishOnboarding() {
    setCompleting(true);
    setError(null);
    try {
      await api.patch('/business', { onboardingCompleted: true, onboardingStep: 7 });
      await refreshMe();
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setCompleting(false);
    }
  }

  const steps = [
    {
      num: 1,
      title: 'Create Business Profile',
      done: true,
      detail: `${activeBusiness?.name} (${activeBusiness?.city}) created.`,
    },
    {
      num: 2,
      title: 'Add First Retail Store / Outlet',
      done: Boolean(readiness?.hasStores),
      detail: readiness?.hasStores
        ? `${readiness.counts.stores} store(s) configured.`
        : 'Add your flagship shop or outlet below.',
      action: !readiness?.hasStores ? 'store-form' : undefined,
    },
    {
      num: 3,
      title: 'Add Products or Import Product Catalog',
      done: Boolean(readiness?.hasProducts),
      detail: readiness?.hasProducts
        ? `${readiness.counts.products} product(s) in catalog.`
        : 'Create products with variants or import via CSV/Excel.',
      link: '/products',
      linkLabel: 'Add Products',
      altLink: '/imports',
      altLabel: 'Import CSV/Excel',
    },
    {
      num: 4,
      title: 'Import or Record Opening Inventory',
      done: Boolean(readiness?.hasInventory),
      detail: readiness?.hasInventory
        ? `${readiness.counts.inventoryRecords} store stock record(s) active.`
        : 'Load opening quantities per variant & store.',
      link: '/inventory',
      linkLabel: 'Record Stock',
      altLink: '/imports',
      altLabel: 'Import Inventory',
    },
    {
      num: 5,
      title: 'Import Historical Sales (or Record First Sale)',
      done: Boolean(readiness?.hasSales),
      detail: readiness?.hasSales
        ? `${readiness.counts.sales} transaction(s) verified.`
        : 'Upload historical invoices to power velocity & dead-stock intelligence.',
      link: '/imports',
      linkLabel: 'Import Sales',
      altLink: '/sales',
      altLabel: 'Record POS Sale',
    },
    {
      num: 6,
      title: 'Validate Information & Review Intelligence',
      done: Boolean(readiness?.hasProducts && readiness?.hasInventory),
      detail: 'Inspect slow-moving stock, valuation, and import audit history.',
      link: '/intelligence',
      linkLabel: 'View Intelligence',
    },
    {
      num: 7,
      title: 'Activate Business Dashboard',
      done: Boolean(activeBusiness?.onboardingCompleted),
      detail: 'Launch your live BI command center with real business figures.',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Guided Business Setup
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Onboard {activeBusiness?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete these steps so your dashboard reflects real sales and stock data — we never display fake sample numbers on a new account.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFinishOnboarding}
          disabled={completing}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {completing && <Loader2 className="h-4 w-4 animate-spin" />}
          Go to Dashboard <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      <div className="space-y-4">
        {steps.map((s) => (
          <div key={s.num} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                {s.done ? (
                  <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-6 w-6 text-slate-300 shrink-0 mt-0.5" />
                )}
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Step {s.num}: {s.title}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">{s.detail}</p>
                </div>
              </div>

              {s.link && (
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    to={s.link}
                    className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    {s.linkLabel}
                  </Link>
                  {s.altLink && (
                    <Link
                      to={s.altLink}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {s.altLabel}
                    </Link>
                  )}
                </div>
              )}
            </div>

            {s.action === 'store-form' && (
              <form
                onSubmit={handleCreateFirstStore}
                className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Store Name (e.g. Main Showroom)"
                  value={storeForm.name}
                  onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. MAIN-01)"
                  value={storeForm.code}
                  onChange={(e) => setStoreForm({ ...storeForm, code: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                />
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={storeForm.city}
                  onChange={(e) => setStoreForm({ ...storeForm, city: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={savingStore}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Store className="h-4 w-4" />
                  {savingStore ? 'Saving...' : 'Add First Store'}
                </button>
              </form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
