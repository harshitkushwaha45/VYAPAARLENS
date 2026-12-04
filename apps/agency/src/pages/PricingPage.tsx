import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { PRICING_TIERS } from '../data/agencyData';
import { RETAIL_APP_URL } from '../lib/api';

export function PricingPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Pricing</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          Simple, Transparent Pricing Built for Indian Retailers
        </h1>
        <p className="mt-3 text-slate-600">
          Every plan starts with a 14-day trial workspace on VyapaarLens Retail. Need agency onboarding or custom workflows? Choose Scale &amp; Agency Implementation.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {PRICING_TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col justify-between rounded-2xl p-8 ${
              tier.highlight
                ? 'border-2 border-blue-700 bg-white shadow-lg relative'
                : 'border border-slate-200 bg-white shadow-sm'
            }`}
          >
            <div>
              {tier.highlight && (
                <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 mb-3">
                  Recommended for 1–3 Outlets
                </span>
              )}
              <h2 className="text-xl font-bold text-slate-900">{tier.name}</h2>
              <p className="mt-2 text-sm text-slate-600">{tier.tagline}</p>

              <div className="mt-6 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-slate-900 tabular-nums">
                  {tier.price}
                </span>
                <span className="text-sm text-slate-500">{tier.period}</span>
              </div>

              <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              {tier.price === 'Custom' ? (
                <Link
                  to="/request-demo?type=CONSULTATION&service=Scale%20%26%20Agency%20Implementation"
                  className="block w-full rounded-lg border border-slate-900 bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-slate-800"
                >
                  Book Agency Consultation
                </Link>
              ) : (
                <a
                  href={`${RETAIL_APP_URL}/register`}
                  target="_blank"
                  rel="noreferrer"
                  className={`block w-full rounded-lg px-4 py-3 text-center text-sm font-semibold ${
                    tier.highlight
                      ? 'bg-blue-700 text-white hover:bg-blue-800'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  Start 14-Day Free Trial
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
