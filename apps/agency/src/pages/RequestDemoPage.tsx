import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { LeadCaptureForm } from '../components/LeadCaptureForm';

export function RequestDemoPage() {
  const [params] = useSearchParams();
  const typeParam = params.get('type');
  const serviceParam = params.get('service');
  const defaultLeadType =
    typeParam === 'CONSULTATION' ? 'CONSULTATION' : 'PRODUCT_DEMO';

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
            Guided Walkthrough &amp; Consultation
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            See VyapaarLens on Real Retail Workflows
          </h1>
          <p className="mt-4 text-sm text-slate-600 leading-relaxed">
            Whether you run a single clothing showroom or three footwear outlets, our team will walk you through how to import your existing Excel/POS exports and spot dead stock within minutes.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">1-on-1 Operations Audit</h2>
                <p className="text-xs text-slate-600">
                  Review your current billing exports, size/colour stock problems, and WhatsApp retention opportunities.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Live VyapaarLens Retail Demo</h2>
                <p className="text-xs text-slate-600">
                  See multi-store stock tracking, dead-stock recovery scenarios, and bilingual English/Hindi insights.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Confidential &amp; Zero Obligation</h2>
                <p className="text-xs text-slate-600">
                  Your business enquiry is stored securely for consultation scheduling only.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <LeadCaptureForm
            defaultLeadType={defaultLeadType}
            defaultServiceInterest={serviceParam || undefined}
            sourcePage="/request-demo"
            submitLabel={
              defaultLeadType === 'CONSULTATION'
                ? 'Book Free Consultation'
                : 'Request Product Demo'
            }
          />
        </div>
      </div>
    </div>
  );
}
