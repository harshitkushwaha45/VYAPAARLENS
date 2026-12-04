import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

const STAGES = [
  {
    stage: 'Stage 1',
    title: 'AI Automation & Business Operations Agency',
    desc: 'Work directly with Indian retail and wholesale owners to solve inventory visibility, billing cleanup, and WhatsApp retention.',
  },
  {
    stage: 'Stage 2',
    title: 'Productised Business Automation',
    desc: 'Turn repeatable store pain points — dead-stock analysis, POS Excel normalization, and consent campaigns — into proven workflows.',
  },
  {
    stage: 'Stage 3',
    title: 'VyapaarLens Retail SaaS',
    desc: 'Deliver multi-tenant subscription software for 1–3 outlet retailers with dashboards, import validation, and BI insights.',
  },
  {
    stage: 'Stage 4',
    title: 'Multi-Industry Intelligence Ecosystem',
    desc: 'Expand seamlessly from clothing & footwear into grocery, cosmetics, electronics, and supermarket workflows.',
  },
  {
    stage: 'Stage 5',
    title: 'VyapaarLens Business Platform',
    desc: 'Connect retailers, distributors, and wholesalers across unified operations, digital storefronts, and demand forecasting.',
  },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">About VyapaarLens</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          Built to modernize traditional Indian businesses with clarity and discipline.
        </h1>
        <p className="mt-4 text-base text-slate-600 leading-relaxed">
          Most software built for small and mid-sized retailers either forces them to abandon their familiar billing tools or overwhelms them with vanity charts. VyapaarLens bridges the gap between everyday shop-floor reality and modern data-driven operations.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Why We Focus on Practical Outcomes</h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>We treat revenue, cost, gross margin, and stock age with strict accounting clarity.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>We never fabricate business metrics or allow autonomous AI price/stock changes without owner sign-off.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>We respect customer consent and Indian privacy standards (DPDP Act 2023) in every workflow.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-7 text-white">
          <h2 className="text-xl font-bold">Initial Target Market</h2>
          <p className="mt-3 text-sm text-slate-300 leading-relaxed">
            Our initial focus is independent <strong>clothing and footwear retailers</strong> operating 1 to 3 outlets across India. Because size, colour, brand, and seasonal turnover create intense inventory lockup, solving these challenges deeply delivers immediate ROI — while our platform architecture scales cleanly into other retail sectors.
          </p>
          <Link
            to="/request-demo"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Book a Free Consultation <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="mt-16">
        <h2 className="text-2xl font-bold text-slate-900">5-Stage Company Roadmap</h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-5">
          {STAGES.map((s) => (
            <div key={s.stage} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">{s.stage}</span>
              <h3 className="mt-2 text-sm font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
