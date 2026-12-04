import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, extractErrorMessage } from '../lib/api';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; simulatedResetToken?: string } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setResult(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Reset Your Password</h1>
        <p className="text-sm text-slate-600">
          Enter your registered business email to generate a password recovery link.
        </p>

        {error && <div className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {result && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-2">
            <p>{result.message}</p>
            {result.simulatedResetToken && (
              <div className="text-xs bg-white p-2 rounded border border-emerald-200">
                <p className="font-semibold">Simulated Dev Email Token:</p>
                <code className="break-all">{result.simulatedResetToken}</code>
                <div className="mt-2">
                  <Link
                    to={`/reset-password?token=${result.simulatedResetToken}`}
                    className="font-semibold text-blue-700 underline"
                  >
                    Proceed to Reset Password →
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@business.in"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            {loading ? 'Sending...' : 'Request Reset Link'}
          </button>
        </form>

        <Link to="/login" className="block text-center text-xs font-semibold text-slate-600">
          ← Back to Login
        </Link>
      </div>
    </div>
  );
}
