import { useEffect, useState, type FormEvent } from 'react';
import { BUSINESS_CATEGORIES, BUSINESS_CATEGORY_LABELS } from '@vyapaarlens/shared';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { submitLead, type SubmitLeadPayload } from '../lib/api';

interface LeadCaptureFormProps {
  defaultLeadType?: SubmitLeadPayload['leadType'];
  defaultServiceInterest?: string;
  sourcePage: string;
  submitLabel?: string;
  showServiceInterest?: boolean;
}

export function LeadCaptureForm({
  defaultLeadType = 'PRODUCT_DEMO',
  defaultServiceInterest = 'VyapaarLens Retail + Dead Stock Detection',
  sourcePage,
  submitLabel = 'Submit Request',
  showServiceInterest = true,
}: LeadCaptureFormProps) {
  const [form, setForm] = useState<SubmitLeadPayload>({
    leadType: defaultLeadType,
    fullName: '',
    businessName: '',
    mobile: '',
    email: '',
    city: '',
    businessCategory: 'CLOTHING',
    outletsCount: 1,
    serviceInterest: defaultServiceInterest,
    message: '',
    sourcePage,
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      leadType: defaultLeadType,
      serviceInterest: defaultServiceInterest,
    }));
  }, [defaultLeadType, defaultServiceInterest]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await submitLead({
        ...form,
        outletsCount: Number(form.outletsCount) || 1,
      });
      setSubmittedRef(response.data?.id || 'RECEIVED');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: { message?: string } } } };
      setError(
        axiosErr?.response?.data?.error?.message ||
          'Unable to submit your request right now. Please verify your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedRef) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-lg font-bold">Request Confirmed</h3>
            <p className="mt-1 text-sm text-emerald-800">
              Thank you, {form.fullName}. Our VyapaarLens team has logged your{' '}
              {form.leadType === 'CONSULTATION'
                ? 'consultation request'
                : form.leadType === 'PRODUCT_DEMO'
                  ? 'product demonstration request'
                  : 'enquiry'}{' '}
              for <strong>{form.businessName}</strong>.
            </p>
            <p className="mt-2 text-xs text-emerald-700 font-mono">
              Reference ID: {submittedRef}
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setForm({
                  ...form,
                  fullName: '',
                  businessName: '',
                  mobile: '',
                  email: '',
                  city: '',
                  message: '',
                });
              }}
              className="mt-4 inline-flex rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Request Type</label>
          <select
            value={form.leadType}
            onChange={(e) =>
              setForm({ ...form, leadType: e.target.value as SubmitLeadPayload['leadType'] })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            <option value="PRODUCT_DEMO">Request a Product Demo</option>
            <option value="CONSULTATION">Book a Free Consultation</option>
            <option value="CONTACT">General Business Enquiry</option>
            <option value="PARTNERSHIP">Agency / POS Partnership</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Your Full Name *</label>
          <input
            type="text"
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="e.g. Rajesh Agarwal"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Business Name *</label>
          <input
            type="text"
            required
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            placeholder="e.g. Shree Vastra Emporium"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Mobile / WhatsApp *</label>
          <input
            type="tel"
            required
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            placeholder="e.g. 9829011223"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Work Email *</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="owner@yourbusiness.in"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">City *</label>
          <input
            type="text"
            required
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="e.g. Jaipur, Surat, Pune"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Business Category</label>
          <select
            value={form.businessCategory}
            onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          >
            {BUSINESS_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {BUSINESS_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Number of Outlets</label>
          <input
            type="number"
            min={1}
            max={500}
            value={form.outletsCount}
            onChange={(e) => setForm({ ...form, outletsCount: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      </div>

      {showServiceInterest && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Primary Area of Interest</label>
          <input
            type="text"
            value={form.serviceInterest}
            onChange={(e) => setForm({ ...form, serviceInterest: e.target.value })}
            placeholder="Inventory intelligence, dead stock recovery, WhatsApp automation..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Tell us about your current billing / stock challenges
        </label>
        <textarea
          rows={3}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Which billing software or Excel workflow do you currently use? What problem do you want to solve first?"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60 transition-colors"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting ? 'Submitting Request...' : submitLabel}
      </button>
    </form>
  );
}
