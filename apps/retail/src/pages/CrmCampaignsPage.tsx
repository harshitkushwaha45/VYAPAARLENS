import { useEffect, useState, type FormEvent } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import {
  CheckCircle2,
  Download,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface CustomerItem {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  city: string | null;
  preferredCategories: string[];
  totalSpend: number;
  orderCount: number;
  lastPurchaseAt: string | null;
  segment: string;
  whatsappConsent: string;
  emailConsent: string;
  isOptedOut: boolean;
}

interface CampaignItem {
  id: string;
  name: string;
  channel: 'WHATSAPP' | 'EMAIL';
  segment: string;
  messagePreview: string;
  status: string;
  targetCount: number;
  consentedCount: number;
  sentCount: number;
  deliveryMode: string;
  createdAt: string;
}

export function CrmCampaignsPage() {
  const { can } = useAuth();
  const canWriteCust = can('customers:write');
  const canDraftCampaign = can('campaigns:draft');
  const canApproveCampaign = can('campaigns:approve');

  const [tab, setTab] = useState<'customers' | 'campaigns'>('customers');
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [templates, setTemplates] = useState<
    Array<{ id: string; name: string; channel: 'WHATSAPP' | 'EMAIL'; subject?: string; body: string }>
  >([]);
  const [messagingStatus, setMessagingStatus] = useState<{
    whatsapp: { provider: string; liveConnected: boolean };
    email: { provider: string; liveConnected: boolean };
  } | null>(null);
  const [segmentFilter, setSegmentFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showAddCust, setShowAddCust] = useState(false);
  const [custForm, setCustForm] = useState({
    name: '',
    mobile: '',
    email: '',
    city: '',
    whatsappConsent: 'OPTED_IN',
  });

  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [campForm, setCampForm] = useState({
    name: '',
    channel: 'WHATSAPP' as 'WHATSAPP' | 'EMAIL',
    segment: 'ALL_OPTED_IN',
    subject: '',
    messagePreview: '',
  });

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [custRes, campRes, tplRes] = await Promise.all([
        api.get('/crm/customers', { params: segmentFilter ? { segment: segmentFilter } : {} }),
        api.get('/campaigns').catch(() => ({ data: { data: { campaigns: [] } } })),
        api.get('/campaigns/templates').catch(() => ({ data: { data: [] } })),
      ]);
      setCustomers(custRes.data.data || []);
      setCampaigns(campRes.data.data?.campaigns || []);
      setMessagingStatus(campRes.data.data?.messagingStatus || null);
      setTemplates(tplRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segmentFilter]);

  async function handleAddCustomer(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/crm/customers', custForm);
      setShowAddCust(false);
      setCustForm({ name: '', mobile: '', email: '', city: '', whatsappConsent: 'OPTED_IN' });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function toggleWhatsAppConsent(c: CustomerItem) {
    try {
      const next = c.whatsappConsent === 'OPTED_IN' ? 'OPTED_OUT' : 'OPTED_IN';
      await api.post(`/crm/customers/${c.id}/consent`, {
        channel: 'WHATSAPP',
        status: next,
        source: 'MANUAL',
      });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function exportCustomerData(id: string, name: string) {
    const res = await api.get(`/crm/customers/${id}/export`);
    const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customer-${name.toLowerCase().replace(/\s+/g, '-')}-dpdp-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function anonymizeCustomer(id: string) {
    if (!window.confirm('Erase personal details (DPDP anonymization) while keeping historical invoice totals?')) return;
    try {
      await api.delete(`/crm/customers/${id}`);
      setNotice('Customer PII anonymized per DPDP workflow.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/campaigns', campForm);
      setShowNewCampaign(false);
      setCampForm({ name: '', channel: 'WHATSAPP', segment: 'ALL_OPTED_IN', subject: '', messagePreview: '' });
      setNotice('Campaign drafted and queued for Owner Approval.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function approveCampaign(id: string) {
    setError(null);
    try {
      await api.post(`/campaigns/${id}/approve`);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function sendCampaign(id: string) {
    setError(null);
    try {
      const res = await api.post(`/campaigns/${id}/send`);
      const c = res.data.data;
      setNotice(
        `Campaign dispatched (${c.deliveryMode} mode): ${c.sentCount} sent, ${c.failedCount} failed.`
      );
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">CRM &amp; WhatsApp Automation</h1>
          <p className="text-sm text-slate-600">
            Transaction-based customer segments, explicit consent tracking, and owner-approved WhatsApp/Email campaigns.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('customers')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'customers' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'
            }`}
          >
            <Users className="h-4 w-4" /> Customers ({customers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('campaigns')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === 'campaigns' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'
            }`}
          >
            <MessageSquare className="h-4 w-4" /> Campaigns ({campaigns.length})
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}
      {notice && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {tab === 'customers' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              <option value="">All Segments</option>
              <option value="HIGH_VALUE">High-Value Customers</option>
              <option value="REGULAR">Regular Customers</option>
              <option value="RETURNING">Returning Customers</option>
              <option value="NEW">New Customers</option>
              <option value="INACTIVE">Inactive (&gt;90d)</option>
              <option value="PROSPECT">Prospects (0 orders)</option>
            </select>

            {canWriteCust && (
              <button
                type="button"
                onClick={() => setShowAddCust(!showAddCust)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" /> Add Customer
              </button>
            )}
          </div>

          {showAddCust && (
            <form
              onSubmit={handleAddCustomer}
              className="rounded-2xl border border-blue-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-6 gap-3"
            >
              <input
                type="text"
                required
                placeholder="Name *"
                value={custForm.name}
                onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="tel"
                required
                placeholder="Mobile *"
                value={custForm.mobile}
                onChange={(e) => setCustForm({ ...custForm, mobile: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={custForm.email}
                onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="City"
                value={custForm.city}
                onChange={(e) => setCustForm({ ...custForm, city: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={custForm.whatsappConsent}
                onChange={(e) => setCustForm({ ...custForm, whatsappConsent: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="OPTED_IN">WhatsApp: Opted In</option>
                <option value="PENDING">WhatsApp: Pending</option>
                <option value="OPTED_OUT">WhatsApp: Opted Out</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Customer
              </button>
            </form>
          )}

          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Segment</th>
                    <th className="p-3">Orders / Spend</th>
                    <th className="p-3">Last Purchase</th>
                    <th className="p-3">WhatsApp Consent</th>
                    <th className="p-3">Privacy (DPDP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3">
                        <p className="font-bold text-slate-900">{c.name}</p>
                        <p className="text-slate-500">
                          {c.mobile} {c.email ? `• ${c.email}` : ''}
                        </p>
                      </td>
                      <td className="p-3">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                          {c.segment.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-3 tabular-nums">
                        {c.orderCount} bills • <strong>{formatINR(c.totalSpend)}</strong>
                      </td>
                      <td className="p-3 text-slate-500">
                        {c.lastPurchaseAt
                          ? new Date(c.lastPurchaseAt).toLocaleDateString('en-IN')
                          : 'No orders'}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={!canWriteCust}
                          onClick={() => toggleWhatsAppConsent(c)}
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            c.whatsappConsent === 'OPTED_IN'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.whatsappConsent === 'OPTED_OUT'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {c.whatsappConsent}
                        </button>
                      </td>
                      <td className="p-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => exportCustomerData(c.id, c.name)}
                          className="text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Download className="h-3.5 w-3.5" /> Export
                        </button>
                        {canWriteCust && (
                          <button
                            type="button"
                            onClick={() => anonymizeCustomer(c.id)}
                            className="text-red-600 hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Erase PII
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-900">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                WhatsApp Provider: <strong>{messagingStatus?.whatsapp.provider || 'simulated'}</strong>{' '}
                | Email Provider: <strong>{messagingStatus?.email.provider || 'simulated'}</strong>{' '}
                (Official Cloud API adapters active; simulated mode clearly logged when credentials are absent).
              </span>
            </div>
            {canDraftCampaign && (
              <button
                type="button"
                onClick={() => setShowNewCampaign(!showNewCampaign)}
                className="rounded-lg bg-blue-700 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-800"
              >
                + Build Campaign
              </button>
            )}
          </div>

          {showNewCampaign && (
            <form
              onSubmit={handleCreateCampaign}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <h2 className="text-base font-bold">New Consent-Verified Campaign</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Campaign Name *"
                  value={campForm.name}
                  onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={campForm.channel}
                  onChange={(e) =>
                    setCampForm({ ...campForm, channel: e.target.value as 'WHATSAPP' | 'EMAIL' })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="WHATSAPP">Official WhatsApp Business</option>
                  <option value="EMAIL">Email (Resend / SES)</option>
                </select>
                <select
                  value={campForm.segment}
                  onChange={(e) => setCampForm({ ...campForm, segment: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="ALL_OPTED_IN">All Opted-In Customers</option>
                  <option value="HIGH_VALUE">High-Value Customers</option>
                  <option value="REGULAR">Regular Customers</option>
                  <option value="INACTIVE">Inactive Customers</option>
                  <option value="NEW">New Customers</option>
                </select>
              </div>

              {templates.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    Load Template (optional):
                  </label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {templates
                      .filter((t) => t.channel === campForm.channel)
                      .map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            setCampForm({
                              ...campForm,
                              name: campForm.name || t.name,
                              subject: t.subject || '',
                              messagePreview: t.body,
                            })
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs hover:bg-blue-50"
                        >
                          {t.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <textarea
                required
                rows={4}
                placeholder="Write message preview (supports {{customer_name}} and {{business_name}}). Include opt-out reminder."
                value={campForm.messagePreview}
                onChange={(e) => setCampForm({ ...campForm, messagePreview: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCampaign(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Save Draft for Approval
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">{camp.name}</h3>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold">
                      {camp.channel}
                    </span>
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {camp.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{camp.messagePreview}</p>
                  <p className="text-xs text-slate-500">
                    Segment: {camp.segment} • Matching Customers: {camp.targetCount} •{' '}
                    <strong>Consented Eligible: {camp.consentedCount}</strong> • Sent:{' '}
                    {camp.sentCount} ({camp.deliveryMode})
                  </p>
                </div>

                {canApproveCampaign && (
                  <div className="flex gap-2 shrink-0">
                    {camp.status === 'PENDING_APPROVAL' && (
                      <button
                        type="button"
                        onClick={() => approveCampaign(camp.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                    )}
                    {camp.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => sendCampaign(camp.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white"
                      >
                        <Send className="h-3.5 w-3.5" /> Dispatch ({camp.consentedCount})
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
