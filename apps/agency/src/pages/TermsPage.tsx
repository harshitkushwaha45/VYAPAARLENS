export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Terms and Conditions</h1>
          <p className="mt-1 text-xs text-slate-500">Last updated: December 2026</p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">1. Platform Usage</h2>
          <p>
            VyapaarLens provides agency consulting services and the VyapaarLens Retail SaaS application. Authorized business users are responsible for maintaining the confidentiality of their login credentials and assigning appropriate team roles.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">2. Financial &amp; Inventory Calculations</h2>
          <p>
            All inventory valuations, gross margin indicators, stock-cover estimates, and dead-stock recovery projections depend on the accuracy of purchase costs, selling prices, and sales history uploaded by the business. Estimated recovery ranges are decision-support projections and not guaranteed revenue outcomes.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">3. Human-in-the-Loop Governance</h2>
          <p>
            VyapaarLens does not automatically modify selling prices, execute supplier purchases, or send promotional campaigns without explicit owner/authorized approval.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">4. External Messaging &amp; Integrations</h2>
          <p>
            WhatsApp Business Cloud API, email delivery, and third-party automation integrations require valid merchant credentials and compliance with Meta/WhatsApp commerce and messaging consent policies. Where credentials are not configured, the platform clearly identifies simulated development previews.
          </p>
        </section>
      </div>
    </div>
  );
}
