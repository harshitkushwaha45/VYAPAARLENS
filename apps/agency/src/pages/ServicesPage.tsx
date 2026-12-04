import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { AGENCY_SERVICES } from '../data/agencyData';

export function ServicesPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Services</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          AI Automation & Business Operations Services
        </h1>
        <p className="mt-3 text-slate-600">
          Each service pairs practical business consulting with our VyapaarLens Retail software infrastructure so your team sees measurable operational improvements.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {AGENCY_SERVICES.map((srv) => (
          <div
            key={srv.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <h2 className="text-xl font-bold text-slate-900">{srv.title}</h2>
              <p className="mt-2 text-sm font-semibold text-blue-700">{srv.outcome}</p>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{srv.description}</p>
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                {srv.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2 text-xs text-slate-700">
                    <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to={`/request-demo?type=CONSULTATION&service=${encodeURIComponent(srv.title)}`}
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800"
            >
              Discuss this service <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
