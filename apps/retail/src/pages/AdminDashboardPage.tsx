import { useEffect, useState } from 'react';
import { formatINR } from '@vyapaarlens/shared';
import { Building2, Loader2, MailCheck, ShieldCheck, Users } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';

interface AdminOverview {
  totalBusinesses: number;
  realBusinesses: number;
  demoBusinesses: number;
  activeBusinesses: number;
  totalUsers: number;
  totalLeads: number;
  newLeads: number;
  openTickets: number;
  monthlyRecurringInr: number;
}

interface AdminBusiness {
  id: string;
  name: string;
  category: string;
  city: string;
  status: string;
  isDemo: boolean;
  _count: { stores: number; products: number; sales: number; memberships: number };
  latestSubscription: { planName: string; status: string; priceInr: number } | null;
}

interface AdminLead {
  id: string;
  leadType: string;
  fullName: string;
  businessName: string;
  mobile: string;
  email: string;
  city: string;
  status: string;
  message: string | null;
  createdAt: string;
}

export function AdminDashboardPage() {
  const [tab, setTab] = useState<'businesses' | 'leads' | 'users'>('businesses');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [businesses, setBusinesses] = useState<AdminBusiness[]>([]);
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [users, setUsers] = useState<
    Array<{ id: string; fullName: string; email: string; isPlatformAdmin: boolean; isActive: boolean }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadAdminData() {
    setLoading(true);
    setError(null);
    try {
      const [ov, biz, ld, usr] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/businesses'),
        api.get('/admin/leads'),
        api.get('/admin/users'),
      ]);
      setOverview(ov.data.data);
      setBusinesses(biz.data.data || []);
      setLeads(ld.data.data || []);
      setUsers(usr.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function updateBusinessStatus(id: string, status: string) {
    setError(null);
    try {
      await api.patch(`/admin/businesses/${id}/status`, { status });
      await loadAdminData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function updateLeadStatus(id: string, status: string) {
    setError(null);
    try {
      await api.patch(`/admin/leads/${id}`, { status });
      await loadAdminData();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function toggleUserActive(id: string, isActive: boolean) {
    setError(null);
    try {
      await api.patch(`/admin/users/${id}/status`, { isActive });
      await loadAdminData();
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

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="h-7 w-7 text-blue-700" />
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            VyapaarLens Platform Administrator Console
          </h1>
          <p className="text-sm text-slate-600">
            Manage retail tenant accounts, subscriptions, agency leads, and platform security.
          </p>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Businesses (Real / Demo)</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {overview.totalBusinesses}{' '}
              <span className="text-xs font-medium text-slate-500">
                ({overview.realBusinesses} / {overview.demoBusinesses})
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Active MRR (INR)</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
              {formatINR(overview.monthlyRecurringInr)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Agency Leads (New / Total)</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {overview.newLeads} / {overview.totalLeads}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Registered Users</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{overview.totalUsers}</p>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('businesses')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'businesses' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'
          }`}
        >
          <Building2 className="h-4 w-4" /> Businesses ({businesses.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('leads')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'leads' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'
          }`}
        >
          <MailCheck className="h-4 w-4" /> Agency Leads ({leads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold ${
            tab === 'users' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200'
          }`}
        >
          <Users className="h-4 w-4" /> Users ({users.length})
        </button>
      </div>

      {tab === 'businesses' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="p-3">Business</th>
                <th className="p-3">Category / City</th>
                <th className="p-3">Usage (Stores / SKUs / Sales)</th>
                <th className="p-3">Subscription</th>
                <th className="p-3">Status</th>
                <th className="p-3">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {businesses.map((b) => (
                <tr key={b.id}>
                  <td className="p-3 font-bold text-slate-900">
                    {b.name}{' '}
                    {b.isDemo && (
                      <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                        DEMO
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {b.category} • {b.city}
                  </td>
                  <td className="p-3 tabular-nums">
                    {b._count.stores} / {b._count.products} / {b._count.sales}
                  </td>
                  <td className="p-3">
                    {b.latestSubscription
                      ? `${b.latestSubscription.planName} (${b.latestSubscription.status})`
                      : 'None'}
                  </td>
                  <td className="p-3 font-semibold">{b.status}</td>
                  <td className="p-3">
                    <select
                      value={b.status}
                      onChange={(e) => updateBusinessStatus(b.id, e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="ONBOARDING">ONBOARDING</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="DEACTIVATED">DEACTIVATED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'leads' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Lead / Business</th>
                <th className="p-3">Contact</th>
                <th className="p-3">Type</th>
                <th className="p-3">Message</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-slate-500">
                    {new Date(l.createdAt).toLocaleDateString('en-IN')}
                  </td>
                  <td className="p-3">
                    <p className="font-bold text-slate-900">{l.businessName}</p>
                    <p className="text-slate-500">
                      {l.fullName} • {l.city}
                    </p>
                  </td>
                  <td className="p-3">
                    <p>{l.mobile}</p>
                    <p className="text-slate-500">{l.email}</p>
                  </td>
                  <td className="p-3 font-semibold">{l.leadType}</td>
                  <td className="p-3 max-w-xs truncate">{l.message || '—'}</td>
                  <td className="p-3">
                    <select
                      value={l.status}
                      onChange={(e) => updateLeadStatus(l.id, e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
                      <option value="CONVERTED">CONVERTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Type</th>
                <th className="p-3">Active</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 font-bold">{u.fullName}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3">{u.isPlatformAdmin ? 'Platform Admin' : 'Tenant User'}</td>
                  <td className="p-3">{u.isActive ? 'Yes' : 'Deactivated'}</td>
                  <td className="p-3">
                    {!u.isPlatformAdmin && (
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u.id, !u.isActive)}
                        className="rounded border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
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
  );
}
