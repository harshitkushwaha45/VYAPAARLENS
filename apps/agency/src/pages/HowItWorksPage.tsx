import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { RETAIL_APP_URL } from '../lib/api';

const STEPS = [
  {
    step: '01',
    title: 'Create Your Business Profile & First Store',
    desc: 'Register with your business name, category, city, and outlet count. Add your primary retail outlet in under 2 minutes.',
  },
  {
    step: '02',
    title: 'Upload Existing Product & Inventory Sheets',
    desc: 'Export CSV or Excel files from your current POS software, Tally, or spreadsheets. Map columns visually using downloadable templates.',
  },
  {
    step: '03',
    title: 'Validate & Guard Data Quality',
    desc: 'VyapaarLens highlights missing SKUs, invalid prices, negative stock, or duplicate invoice numbers before writing anything to your ledger.',
  },
  {
    step: '04',
    title: 'Import Historical Sales Transactions',
    desc: 'Load past sales bills to establish real velocity, category contribution, store performance, and customer purchase history.',
  },
  {
    step: '05',
    title: 'Identify Slow-Moving & Dead-Stock Capital',
    desc: 'Review ageing buckets, days since last sale, stock cover days, and purchase-cost value tied up in underperforming variants.',
  },
  {
    step: '06',
    title: 'Approve Margin-Safe Recovery Actions',
    desc: 'Review discount, bundle, and inter-store transfer recommendations that respect your configured margin floor — nothing changes without approval.',
  },
  {
    step: '07',
    title: 'Automate Consent-Verified Customer Outreach',
    desc: 'Launch WhatsApp or email reactivation and new-arrival campaigns strictly to opted-in customers via official messaging APIs.',
  },
];

export function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">How It Works</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
          From Scattered Spreadsheets to Structured Business Intelligence
        </h1>
        <p className="mt-3 text-slate-600">
          No complex ERP overhaul. Keep your existing billing counter running while VyapaarLens turns your daily exports into clear operational decisions.
        </p>
      </div>

      <div className="mt-12 space-y-4">
        {STEPS.map((s) => (
          <div
            key={s.step}
            className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-base font-bold text-emerald-400">
              {s.step}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{s.title}</h2>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-4">
        <a
          href={`${RETAIL_APP_URL}/register`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Start 14-Day Free Trial <ArrowRight className="h-4 w-4" />
        </a>
        <Link
          to="/request-demo"
          className="rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Book Guided Setup Call
        </Link>
      </div>
    </div>
  );
}
