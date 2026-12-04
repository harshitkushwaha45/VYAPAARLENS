import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { formatINR } from '@vyapaarlens/shared';
import { Bot, Loader2, MapPin, MessageCircle, Search, Send, Store } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';

interface StorefrontData {
  business: {
    name: string;
    slug: string;
    category: string;
    city: string;
    address: string | null;
    whatsappNumber: string;
    mobile: string;
    tagline: string | null;
    isDemo: boolean;
  };
  stores: Array<{ id: string; name: string; city: string; address: string | null }>;
  categories: Array<{ id: string; name: string; slug: string }>;
  products: Array<{
    id: string;
    name: string;
    sku: string;
    description: string | null;
    sellingPrice: number;
    mrp: number | null;
    category: { name: string; slug: string } | null;
    brand: { name: string } | null;
    variants: Array<{
      id: string;
      sku: string;
      variantName: string;
      size: string | null;
      color: string | null;
      sellingPrice: number;
      totalStock: number;
    }>;
  }>;
}

export function StorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<StorefrontData | null>(null);
  const [search, setSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [chatQuery, setChatQuery] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'bot'; text: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);

  async function loadCatalog(qVal = search, catVal = categorySlug) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/public/storefront/${slug}`, {
        params: {
          ...(qVal ? { q: qVal } : {}),
          ...(catVal ? { category: catVal } : {}),
        },
      });
      setData(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Storefront unavailable.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCatalog('', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  async function handleAskAssistant(e: FormEvent) {
    e.preventDefault();
    if (!chatQuery.trim()) return;
    const userMsg = chatQuery.trim();
    setChatMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setChatQuery('');
    setChatLoading(true);
    try {
      const res = await api.post(`/public/storefront/${slug}/assistant`, { query: userMsg });
      setChatMessages((prev) => [...prev, { role: 'bot', text: res.data.data.reply }]);
    } catch (err) {
      setChatMessages((prev) => [...prev, { role: 'bot', text: extractErrorMessage(err) }]);
    } finally {
      setChatLoading(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-7 w-7 animate-spin text-blue-700" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center max-w-md">
          <Store className="mx-auto h-10 w-10 text-slate-400" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Digital Storefront Unavailable</h1>
          <p className="mt-1 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  const biz = data.business;
  const waDigits = (biz.whatsappNumber || biz.mobile).replace(/[^0-9]/g, '');
  const waHref = `https://wa.me/${waDigits.length === 10 ? `91${waDigits}` : waDigits}?text=${encodeURIComponent(`Hi ${biz.name}, I saw your catalogue on VyapaarLens.`)}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-slate-900 text-white py-8 px-4">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            {biz.isDemo && (
              <span className="inline-block rounded bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 mb-2">
                DEMO STOREFRONT CATALOGUE
              </span>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold">{biz.name}</h1>
            <p className="mt-1 text-sm text-slate-300">
              {biz.tagline || `${biz.category} Store in ${biz.city}`}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-400">
              <MapPin className="h-3.5 w-3.5" />
              {data.stores.map((s) => `${s.name} (${s.city})`).join(' • ') || biz.city}
            </p>
          </div>

          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-500 shrink-0"
          >
            <MessageCircle className="h-4 w-4" /> Enquire on WhatsApp
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Catalogue Column */}
        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadCatalog(search, categorySlug)}
                placeholder="Search shirts, colours, sizes..."
                className="w-full text-sm focus:outline-none"
              />
            </div>
            <select
              value={categorySlug}
              onChange={(e) => {
                setCategorySlug(e.target.value);
                loadCatalog(search, e.target.value);
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            >
              <option value="">All Categories</option>
              {data.categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadCatalog(search, categorySlug)}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white"
            >
              Search
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.products.map((p) => (
              <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">{p.name}</h2>
                    <span className="text-base font-extrabold text-blue-700 tabular-nums shrink-0">
                      {formatINR(p.sellingPrice)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {p.category?.name || 'Retail'} {p.brand ? `• ${p.brand.name}` : ''}
                  </p>
                  {p.description && <p className="mt-2 text-xs text-slate-600">{p.description}</p>}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Available Variants &amp; Live Stock:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.variants.map((v) => (
                      <span
                        key={v.id}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium ${
                          v.totalStock > 0
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-400 line-through'
                        }`}
                      >
                        {v.variantName} ({v.totalStock > 0 ? `${v.totalStock} left` : 'Out'})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Shopping Assistant Column */}
        <div className="lg:col-span-4">
          <div className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col h-[520px]">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bot className="h-5 w-5 text-blue-700" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">AI Shopping Assistant</h2>
                <p className="text-[11px] text-slate-500">
                  Checks real variants, prices &amp; stock availability
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-3 text-xs">
              {chatMessages.length === 0 && (
                <div className="space-y-2 text-slate-500">
                  <p>Try asking:</p>
                  {[
                    "Show me men's shirts under ₹1,000",
                    'Do you have anything in black?',
                    'How can I contact the store?',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setChatQuery(q)}
                      className="block w-full text-left rounded-lg border border-slate-200 bg-slate-50 p-2 hover:bg-blue-50"
                    >
                      &quot;{q}&quot;
                    </button>
                  ))}
                </div>
              )}

              {chatMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-3 whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-700 text-white ml-6'
                      : 'bg-slate-100 text-slate-800 mr-4'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {chatLoading && <Loader2 className="h-4 w-4 animate-spin text-blue-700" />}
            </div>

            <form onSubmit={handleAskAssistant} className="pt-3 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={chatQuery}
                onChange={(e) => setChatQuery(e.target.value)}
                placeholder="Ask about price, colour, size..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="rounded-lg bg-blue-700 p-2 text-white hover:bg-blue-800"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
