import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bot,
  Boxes,
  Compass,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UI_STRINGS } from '../lib/i18n';
import { AGENCY_APP_URL } from '../lib/api';

export function AppShell() {
  const { user, activeBusiness, memberships, lang, can, setLanguage, switchBusiness, logout } =
    useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const t = UI_STRINGS[lang];

  const navItems = [
    { to: '/dashboard', label: t.dashboard, icon: LayoutDashboard, show: Boolean(activeBusiness) },
    {
      to: '/onboarding',
      label: t.onboarding,
      icon: Compass,
      show: Boolean(activeBusiness) && !activeBusiness?.onboardingCompleted,
    },
    {
      to: '/products',
      label: t.products,
      icon: Package,
      show: Boolean(activeBusiness) && can('products:read'),
    },
    {
      to: '/inventory',
      label: t.inventory,
      icon: Boxes,
      show: Boolean(activeBusiness) && can('inventory:read'),
    },
    {
      to: '/imports',
      label: t.imports,
      icon: FileSpreadsheet,
      show: Boolean(activeBusiness) && can('imports:read'),
    },
    {
      to: '/intelligence',
      label: t.intelligence,
      icon: TrendingUp,
      show: Boolean(activeBusiness) && can('analytics:read'),
    },
    {
      to: '/sales',
      label: t.sales,
      icon: BarChart3,
      show: Boolean(activeBusiness) && can('sales:read'),
    },
    {
      to: '/assistant',
      label: t.aiAssistant,
      icon: Bot,
      show: Boolean(activeBusiness) && can('ai:query'),
    },
    {
      to: '/crm',
      label: t.crm,
      icon: Users,
      show: Boolean(activeBusiness) && can('customers:read'),
    },
    {
      to: '/settings',
      label: t.settings,
      icon: Settings,
      show: Boolean(activeBusiness),
    },
    {
      to: '/admin',
      label: t.adminPortal,
      icon: ShieldCheck,
      show: Boolean(user?.isPlatformAdmin),
    },
  ].filter((n) => n.show);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-200 border-r border-slate-800">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <BarChart3 className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-white leading-none">VyapaarLens Retail</p>
            <p className="text-[10px] text-slate-400 mt-0.5">See Your Business. Grow Smarter.</p>
          </div>
        </div>

        {activeBusiness && (
          <div className="px-4 py-3 border-b border-slate-800">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Active Workspace
            </p>
            {memberships.length > 1 ? (
              <select
                value={activeBusiness.id}
                onChange={(e) => switchBusiness(e.target.value)}
                className="mt-1 w-full rounded bg-slate-800 border border-slate-700 px-2 py-1.5 text-xs font-semibold text-white"
              >
                {memberships.map((m) => (
                  <option key={m.businessId} value={m.businessId}>
                    {m.business.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-1 text-sm font-bold text-white truncate">{activeBusiness.name}</p>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-blue-900/60 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                {activeBusiness.role.replace(/_/g, ' ')}
              </span>
              {activeBusiness.isDemo && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  DEMO DATA
                </span>
              )}
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}

          {activeBusiness && (
            <Link
              to={`/s/${activeBusiness.slug}`}
              target="_blank"
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-emerald-300 hover:bg-slate-800 mt-4"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>{t.storefront}</span>
            </Link>
          )}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Language</span>
            <div className="flex rounded bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  lang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2 py-0.5 rounded text-xs font-semibold ${
                  lang === 'hi' ? 'bg-blue-600 text-white' : 'text-slate-400'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
          <div className="text-xs text-slate-400 truncate">{user?.email}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.logout}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative flex w-72 flex-col bg-slate-900 text-white p-4">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-bold">VyapaarLens Retail</span>
              <button type="button" onClick={() => setSidebarOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                        isActive ? 'bg-blue-600 text-white' : 'text-slate-300'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-slate-700 py-2 text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" /> {t.logout}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-700 truncate">
              {activeBusiness ? activeBusiness.name : 'Platform Administration'}
            </span>
            {activeBusiness?.isDemo && (
              <span className="hidden sm:inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                Demo Workspace
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <a
              href={AGENCY_APP_URL}
              target="_blank"
              rel="noreferrer"
              className="text-slate-500 hover:text-slate-900 hidden sm:inline-flex items-center gap-1"
            >
              Agency Website <ExternalLink className="h-3 w-3" />
            </a>
            <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
              {user?.fullName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
