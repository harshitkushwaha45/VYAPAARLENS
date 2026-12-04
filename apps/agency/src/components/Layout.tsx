import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Menu, X, ArrowUpRight } from 'lucide-react';
import { RETAIL_APP_URL } from '../lib/api';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/solutions', label: 'Industries' },
  { to: '/retail', label: 'VyapaarLens Retail' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm">
              <BarChart3 className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-slate-900 leading-none">
                VyapaarLens
              </span>
              <span className="block text-[11px] font-medium text-slate-500 mt-0.5">
                See Your Business. Grow Smarter.
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${
                    isActive ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <a
              href={`${RETAIL_APP_URL}/login`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              SaaS Login
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <Link
              to="/request-demo"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 transition-colors"
            >
              Request Demo
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-md px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <a
                href={`${RETAIL_APP_URL}/login`}
                target="_blank"
                rel="noreferrer"
                className="w-full text-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                SaaS Login
              </a>
              <Link
                to="/request-demo"
                onClick={() => setMobileOpen(false)}
                className="w-full text-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Request Product Demo
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 text-white font-bold text-lg">
                <BarChart3 className="h-5 w-5 text-emerald-400" />
                VyapaarLens
              </div>
              <p className="mt-2 text-sm text-slate-400">
                See Your Business. Grow Smarter. AI Automation & Business Operations for Indian retailers and growing enterprises.
              </p>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white">Company</h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link to="/about" className="hover:text-white">About Us</Link></li>
                <li><Link to="/services" className="hover:text-white">Services</Link></li>
                <li><Link to="/solutions" className="hover:text-white">Industry Solutions</Link></li>
                <li><Link to="/how-it-works" className="hover:text-white">How It Works</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white">VyapaarLens Retail</h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link to="/retail" className="hover:text-white">Product Overview</Link></li>
                <li><Link to="/pricing" className="hover:text-white">Pricing Plans</Link></li>
                <li><Link to="/request-demo" className="hover:text-white">Request a Demo</Link></li>
                <li>
                  <a href={`${RETAIL_APP_URL}/register`} target="_blank" rel="noreferrer" className="hover:text-white">
                    Start Business Registration
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white">Legal & Support</h4>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
                <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-slate-800 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} VyapaarLens Technologies. Built for Indian Businesses.</p>
            <p>Multi-tenant SaaS & AI Business Operations Platform</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
