import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, BarChart3, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage, AGENCY_APP_URL } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(email, password);
      if (res.isPlatformAdmin && !res.hasBusiness) {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">VyapaarLens Retail</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in to your business dashboard</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@business.in"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-blue-700 hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            New to VyapaarLens?{' '}
            <Link to="/register" className="font-semibold text-blue-700 hover:underline">
              Register Business Account
            </Link>
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="font-bold uppercase tracking-wider text-amber-800">
            Seeded Demonstration Workspaces (Isolated Demo Data)
          </p>
          <p className="mt-1 text-amber-800">
            Select a sample business account to explore seeded data, or register your own clean workspace above:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail('demo.clothing@vyapaarlens.in');
                setPassword('DemoRetail!2026');
              }}
              className="rounded border border-amber-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-amber-100"
            >
              Fill Clothing Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('demo.footwear@vyapaarlens.in');
                setPassword('DemoFootwear!2026');
              }}
              className="rounded border border-amber-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-amber-100"
            >
              Fill Footwear Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('admin@vyapaarlens.in');
                setPassword('ChangeMe!Admin123');
              }}
              className="rounded border border-amber-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-amber-100"
            >
              Fill Platform Admin
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          <a href={AGENCY_APP_URL} className="hover:underline">
            ← Back to VyapaarLens Website
          </a>
        </p>
      </div>
    </div>
  );
}
