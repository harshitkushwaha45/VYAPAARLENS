import { Mail, MapPin, Phone } from 'lucide-react';
import { LeadCaptureForm } from '../components/LeadCaptureForm';

export function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Contact Us</p>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
            Let&apos;s Modernise Your Business Operations
          </h1>
          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Have questions about VyapaarLens Retail subscriptions, custom AI automation, or POS migration? Send us a message and our operations team will respond within one business day.
          </p>

          <div className="mt-8 space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-blue-700 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">Email</p>
                <p>hello@vyapaarlens.in</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-blue-700 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">Business Hours</p>
                <p>Monday – Saturday, 10:00 AM – 7:00 PM IST</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-blue-700 shrink-0" />
              <div>
                <p className="font-semibold text-slate-900">Serving Retailers Across India</p>
                <p>Remote onboarding nationwide &amp; dedicated implementation support</p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <LeadCaptureForm
            defaultLeadType="CONTACT"
            sourcePage="/contact"
            submitLabel="Send Message"
            showServiceInterest={false}
          />
        </div>
      </div>
    </div>
  );
}
