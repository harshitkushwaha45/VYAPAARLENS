import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Loader2, Plus, Settings, Store, Users } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function StoresSettingsPage() {
  const { activeBusiness, can, refreshMe } = useAuth();
  const canManageBiz = can('business:manage');
  const canManageTeam = can('team:manage');
  const canWriteStores = can('stores:write');

  const [stores, setStores] = useState<
    Array<{ id: string; name: string; code: string; city: string; isPrimary: boolean; isActive: boolean }>
  >([]);
  const [team, setTeam] = useState<
    Array<{
      id: string;
      roleCode: string;
      isActive: boolean;
      user: { fullName: string; email: string; mobile: string | null };
    }>
  >([]);
  const [bizForm, setBizForm] = useState({
    marginFloorPercent: 10,
    slowMovingDays: 45,
    deadStockDays: 90,
    storefrontEnabled: false,
    whatsappNumber: '',
    tagline: '',
  });
  const [newStore, setNewStore] = useState({ name: '', code: '', city: '', address: '' });
  const [newMember, setNewMember] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    roleCode: 'STORE_MANAGER',
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [bizRes, teamRes] = await Promise.all([
        api.get('/business'),
        canManageTeam ? api.get('/business/team') : Promise.resolve({ data: { data: [] } }),
      ]);
      const b = bizRes.data.data.business;
      setStores(b.stores || []);
      setBizForm({
        marginFloorPercent: b.marginFloorPercent,
        slowMovingDays: b.slowMovingDays,
        deadStockDays: b.deadStockDays,
        storefrontEnabled: b.storefrontEnabled,
        whatsappNumber: b.whatsappNumber || '',
        tagline: b.tagline || '',
      });
      setTeam(teamRes.data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await api.patch('/business', bizForm);
      await refreshMe();
      setMsg('Business thresholds & storefront settings saved.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleAddStore(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/business/stores', newStore);
      setNewStore({ name: '', code: '', city: '', address: '' });
      setMsg('Store outlet added.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/business/team', newMember);
      setNewMember({ fullName: '', email: '', mobile: '', password: '', roleCode: 'STORE_MANAGER' });
      setMsg('Team member added.');
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-14">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Stores, Team &amp; Business Settings</h1>
        <p className="text-sm text-slate-600">
          Configure retail outlets, team roles, inventory intelligence thresholds, and digital storefront visibility.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}
      {msg && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{msg}</div>}

      {/* Stores */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Store className="h-5 w-5 text-blue-700" /> Retail Stores / Outlets
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {stores.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-500">
                  {s.code} • {s.city}
                </p>
              </div>
              {s.isPrimary && (
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                  PRIMARY
                </span>
              )}
            </div>
          ))}
        </div>

        {canWriteStores && (
          <form onSubmit={handleAddStore} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
            <input
              type="text"
              required
              placeholder="Store Name"
              value={newStore.name}
              onChange={(e) => setNewStore({ ...newStore, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Store Code (e.g. JPR-03)"
              value={newStore.code}
              onChange={(e) => setNewStore({ ...newStore, code: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
            />
            <input
              type="text"
              required
              placeholder="City"
              value={newStore.city}
              onChange={(e) => setNewStore({ ...newStore, city: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add Store
            </button>
          </form>
        )}
      </div>

      {/* Business Thresholds & Digital Storefront */}
      {canManageBiz && (
        <form
          onSubmit={handleSaveSettings}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Settings className="h-5 w-5 text-blue-700" /> Intelligence Thresholds &amp; Digital Storefront
            </h2>
            {activeBusiness && (
              <a
                href={`/s/${activeBusiness.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
              >
                Open Public Storefront <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Margin Floor (%)
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={bizForm.marginFloorPercent}
                onChange={(e) =>
                  setBizForm({ ...bizForm, marginFloorPercent: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Slow-Moving Threshold (Days)
              </label>
              <input
                type="number"
                min={7}
                value={bizForm.slowMovingDays}
                onChange={(e) =>
                  setBizForm({ ...bizForm, slowMovingDays: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Dead-Stock Threshold (Days)
              </label>
              <input
                type="number"
                min={15}
                value={bizForm.deadStockDays}
                onChange={(e) =>
                  setBizForm({ ...bizForm, deadStockDays: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Store WhatsApp Contact Number"
              value={bizForm.whatsappNumber}
              onChange={(e) => setBizForm({ ...bizForm, whatsappNumber: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Storefront Tagline"
              value={bizForm.tagline}
              onChange={(e) => setBizForm({ ...bizForm, tagline: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={bizForm.storefrontEnabled}
              onChange={(e) => setBizForm({ ...bizForm, storefrontEnabled: e.target.checked })}
            />
            Enable Public Digital Storefront &amp; AI Shopping Assistant
          </label>

          <div>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Save Settings
            </button>
          </div>
        </form>
      )}

      {/* Team Members */}
      {canManageTeam && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-700" /> Team Members &amp; Role-Based Access
          </h2>

          <div className="divide-y divide-slate-100 text-xs">
            {team.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{m.user.fullName}</p>
                  <p className="text-slate-500">{m.user.email}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                  {m.roleCode}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMember} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-slate-100">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={newMember.fullName}
              onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              placeholder="Email"
              value={newMember.email}
              onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Temp Password"
              value={newMember.password}
              onChange={(e) => setNewMember({ ...newMember, password: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={newMember.roleCode}
              onChange={(e) => setNewMember({ ...newMember, roleCode: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="STORE_MANAGER">Store Manager</option>
              <option value="STAFF_MEMBER">Staff Member</option>
              <option value="READ_ONLY_ANALYST">Read-Only Analyst</option>
              <option value="BUSINESS_OWNER">Business Owner</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Add User
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
