export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Legal</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Privacy Policy</h1>
          <p className="mt-1 text-xs text-slate-500">Last updated: December 2026</p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">1. Data Ownership &amp; Multi-Tenant Isolation</h2>
          <p>
            Businesses using VyapaarLens Retail retain full ownership of their product, inventory, sales, and customer records. Each tenant&apos;s data is isolated using strict business-scoped database access controls and role-based permissions. One retailer can never inspect another retailer&apos;s private business metrics.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">2. Indian Privacy &amp; DPDP Act Compliance</h2>
          <p>
            VyapaarLens follows principles aligned with India&apos;s Digital Personal Data Protection (DPDP) Act, 2023. Customer phone numbers and emails uploaded by retailers are processed solely as a data processor on the retailer&apos;s instructions. Promotional WhatsApp or email campaigns require documented opt-in consent, and opt-out requests are enforced immediately.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">3. Lead &amp; Enquiry Information</h2>
          <p>
            When you submit a consultation, product demo, or contact form on the VyapaarLens website, we collect your name, business details, mobile number, email, and city strictly to respond to your enquiry and deliver requested demonstrations.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">4. AI Processing Safeguards</h2>
          <p>
            When AI assistant features are enabled, queries are answered read-only using verified business aggregates. VyapaarLens never shares one tenant&apos;s commercial data with another tenant or uses your private retail records to fabricate metrics.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900">5. Export &amp; Deletion Requests</h2>
          <p>
            Retailers and end customers may exercise data export and deletion/anonymisation rights directly inside VyapaarLens Retail CRM tools or by emailing privacy@vyapaarlens.in.
          </p>
        </section>
      </div>
    </div>
  );
}
