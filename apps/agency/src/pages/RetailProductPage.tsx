import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  FileSpreadsheet,
  Layers,
  MessageSquare,
  PackageSearch,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { RETAIL_APP_URL } from '../lib/api';

const MODULES = [
  {
    icon: BarChart3,
    title: 'Business Intelligence Dashboard',
    desc: 'Today, yesterday, 7/30/90-day, and custom date revenue, transactions, units sold, inventory valuation, and verified gross margin.',
  },
  {
    icon: Layers,
    title: 'Product & Variant Matrix',
    desc: 'Manage independent SKUs across Sizes, Colours, Designs, Brands, and Models across 1 to multiple retail outlets.',
  },
  {
    icon: FileSpreadsheet,
    title: 'CSV & Excel Import Centre',
    desc: 'Import products, variants, opening stock, sales invoices, and customers with column mapping, row validation, and duplicate bill guards.',
  },
  {
    icon: PackageSearch,
    title: 'Inventory Intelligence Engine',
    desc: 'SQL-backed slow-moving velocity, configurable stock ageing buckets, stock-cover days, and low-stock reorder alerts.',
  },
  {
    icon: ShieldAlert,
    title: 'Dead Stock Recovery Copilot',
    desc: 'Identifies trapped capital, suggests bundle/discount/transfer actions, enforces margin floors, and requires owner approval.',
  },
  {
    icon: Bot,
    title: 'AI Business Insights Assistant',
    desc: 'Read-only bilingual (English & Hindi) business assistant grounded strictly in your authenticated store metrics.',
  },
  {
    icon: Users,
    title: 'Customer CRM & Segments',
    desc: 'Automatically segment High-Value, Regular, New, Returning, and Inactive customers with DPDP-compliant consent tracking.',
  },
  {
    icon: MessageSquare,
    title: 'WhatsApp & Email Campaigns',
    desc: 'Draft templates, verify customer opt-in consent, preview messages, obtain owner approval, and send via Official Cloud APIs.',
  },
];

export function RetailProductPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-slate-900 p-8 sm:p-12 text-white">
        <span className="inline-block rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300">
          Primary Software Product
        </span>
        <h1 className="mt-4 text-3xl font-extrabold sm:text-5xl">VyapaarLens Retail</h1>
        <p className="mt-4 max-w-2xl text-slate-300 text-base sm:text-lg leading-relaxed">
          Multi-tenant retail operations and inventory intelligence SaaS designed for Indian store owners who want clarity over every rupee tied up in stock.
        </p>

        <div className="mt-8 flex flex-wrap gap-4">
          <a
            href={`${RETAIL_APP_URL}/register`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Register Business Account <ArrowUpRight className="h-4 w-4" />
          </a>
          <a
            href={`${RETAIL_APP_URL}/login`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Login to Dashboard
          </a>
          <Link
            to="/request-demo"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-600"
          >
            Request Guided Demo
          </Link>
        </div>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">{m.title}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{m.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
