import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { INDUSTRY_SOLUTIONS } from '../data/agencyData';

export function SolutionsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
          Industry Solutions
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          Tailored for Clothing & Footwear Today, Extensible Across Indian Retail
        </h1>
        <p className="mt-3 text-slate-600">
          Our core platform is deeply specialized for multi-variant fashion and footwear retail, while our underlying PostgreSQL schema and modular services accommodate adjacent retail and wholesale categories as you grow.
        </p>
      </div>

      <div className="mt-10 space-y-6">
        {INDUSTRY_SOLUTIONS.map((ind) => (
          <section
            key={ind.id}
            id={ind.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold text-slate-900">{ind.name}</h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  ind.badge === 'Initial Core Focus'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {ind.badge}
              </span>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Typical Operational Challenge
                </h3>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">{ind.challenge}</p>
              </div>
              <div className="rounded-xl bg-blue-50/60 p-4 border border-blue-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  VyapaarLens Solution
                </h3>
                <p className="mt-2 text-sm text-slate-800 leading-relaxed">{ind.solution}</p>
              </div>
            </div>

            <div className="mt-5">
              <Link
                to={`/request-demo?type=PRODUCT_DEMO&service=${encodeURIComponent(ind.name)}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
              >
                Request a {ind.name} walkthrough <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
