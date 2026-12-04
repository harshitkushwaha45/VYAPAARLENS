import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Database,
  Layers,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { BRAND } from '@vyapaarlens/shared';
import { AGENCY_SERVICES, BUSINESS_OUTCOMES, INDUSTRY_SOLUTIONS } from '../data/agencyData';
import { RETAIL_APP_URL } from '../lib/api';

export function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                <span>AI Automation & Business Operations for Indian Retailers</span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.12]">
                {BRAND.agencyHeadline}
              </h1>

              <p className="mt-5 max-w-2xl text-base text-slate-300 sm:text-lg leading-relaxed">
                {BRAND.agencySubtitle}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3.5">
                <Link
                  to="/request-demo?type=CONSULTATION"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 transition-colors"
                >
                  Book a Free Consultation
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/request-demo?type=PRODUCT_DEMO"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800/80 px-6 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Request a Product Demo
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Works with existing POS & Excel exports
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Built for 1–3 outlet clothing & footwear stores
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  English & Hindi insights
                </span>
              </div>
            </div>

            {/* Product Architecture Preview Card — Clearly marked as Illustrative Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-700/80 bg-slate-800/90 p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                      VyapaarLens Retail
                    </p>
                    <p className="text-sm font-semibold text-white">
                      Illustrative Product Preview
                    </p>
                  </div>
                  <span className="rounded bg-slate-700 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    Multi-Store SaaS
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">Variant Inventory Intelligence</span>
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                        Dead Stock Copilot
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-white">
                      Size/Colour ageing, stock cover days & purchase-cost lockup calculated via verified SQL formulas.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3.5">
                      <Layers className="h-4 w-4 text-blue-400" />
                      <p className="mt-2 text-xs font-semibold text-white">Excel & POS Import</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Row validation & duplicate bill guard
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-3.5">
                      <MessageSquare className="h-4 w-4 text-emerald-400" />
                      <p className="mt-2 text-xs font-semibold text-white">WhatsApp Campaigns</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Consent-first & owner-approved
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Zero fabricated metrics — real data only.</span>
                    <a
                      href={`${RETAIL_APP_URL}/register`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                    >
                      Open SaaS App <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Business Outcomes */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Practical Business Outcomes
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            We don&apos;t sell AI hype. We help retailers protect cash flow and grow sustainably.
          </h2>
          <p className="mt-3 text-slate-600">
            Independent clothing, footwear, and retail shops lose lakhs each year in broken size curves, unsold seasonal stock, and disconnected spreadsheets. VyapaarLens fixes the operational foundation first.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {BUSINESS_OUTCOMES.map((outcome, index) => (
            <div
              key={outcome}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-xs font-bold text-blue-700">
                {String(index + 1).padStart(2, '0')}
              </span>
              <p className="mt-3 text-sm font-medium text-slate-800 leading-snug">{outcome}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Services Preview */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Agency & SaaS Capabilities
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
                End-to-End Business Modernization Services
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
            >
              View all 9 services <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {AGENCY_SERVICES.slice(0, 6).map((service) => (
              <div
                key={service.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 hover:border-blue-300 transition-colors"
              >
                <h3 className="text-lg font-bold text-slate-900">{service.title}</h3>
                <p className="mt-2 text-sm font-medium text-blue-800">{service.outcome}</p>
                <p className="mt-2 text-sm text-slate-600">{service.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Initial Target Market & Multi-Industry Architecture */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Industry Solutions
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
              Starting Deep in Clothing & Footwear — Architected for All Retail
            </h2>
          </div>
          <Link
            to="/solutions"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Explore all industries <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {INDUSTRY_SOLUTIONS.slice(0, 6).map((ind) => (
            <div key={ind.id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  ind.badge === 'Initial Core Focus'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {ind.badge}
              </span>
              <h3 className="mt-3 text-lg font-bold text-slate-900">{ind.name}</h3>
              <p className="mt-2 text-sm text-slate-600">{ind.solution}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Two Connected Products */}
      <section className="bg-slate-900 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-800/50 p-6">
              <Database className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 text-lg font-bold">Keep Your Existing POS</h3>
              <p className="mt-2 text-sm text-slate-300">
                Upload CSV or Excel exports from Tally, Marg, Vyapar, or custom billing sheets without replacing hardware.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-800/50 p-6">
              <TrendingUp className="h-6 w-6 text-blue-400" />
              <h3 className="mt-4 text-lg font-bold">Deterministic Financial Math</h3>
              <p className="mt-2 text-sm text-slate-300">
                Sales revenue, inventory valuation, stock cover, and margins are computed strictly in SQL/backend logic — never guessed by AI.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-800/50 p-6">
              <ShieldCheck className="h-6 w-6 text-amber-400" />
              <h3 className="mt-4 text-lg font-bold">Human-Approved Actions</h3>
              <p className="mt-2 text-sm text-slate-300">
                VyapaarLens recommends discount scenarios and customer campaigns, while owners approve every price and message.
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-6 rounded-2xl border border-slate-700 bg-slate-800/80 p-8">
            <div>
              <h2 className="text-2xl font-bold">Ready to see VyapaarLens on your store data?</h2>
              <p className="mt-1 text-sm text-slate-300">
                Book a live walkthrough or register your business workspace on VyapaarLens Retail.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/request-demo"
                className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500"
              >
                Request Product Demo
              </Link>
              <Link
                to="/retail"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <BarChart3 className="h-4 w-4" /> Explore Retail SaaS
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
