import { useEffect, useState, type FormEvent } from 'react';
import { Bot, Loader2, Send, ShieldCheck } from 'lucide-react';
import { api, extractErrorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const SAMPLE_QUESTIONS = {
  en: [
    'Which products performed best this month?',
    'Which products have not sold recently?',
    'Which products require restocking?',
    'Which categories are underperforming?',
    'How did sales compare with last month?',
    'Which products should I consider discounting?',
    'How much inventory value is tied up in slow-moving products?',
  ],
  hi: [
    'इस महीने कौन से उत्पाद सबसे अच्छा बिके?',
    'कौन से उत्पादों में कम स्टॉक है और रीस्टॉक चाहिए?',
    'धीमे और डेड स्टॉक में कितनी पूंजी अटकी है?',
    'पिछले महीने की तुलना में बिक्री कैसी रही?',
  ],
};

interface InsightHistoryItem {
  id: string;
  title: string;
  summary: string;
  language: string;
  provider: string;
  createdAt: string;
}

export function AIAssistantPage() {
  const { lang } = useAuth();
  const [queryLang, setQueryLang] = useState<'en' | 'hi'>(lang);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<{
    answer: string;
    providerUsed: string;
    readOnlyNotice: string;
    fallbackReason?: string;
  } | null>(null);
  const [history, setHistory] = useState<InsightHistoryItem[]>([]);
  const [aiStatus, setAiStatus] = useState<{
    defaultProvider: string;
    configuredProviders: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadHistory() {
    try {
      const res = await api.get('/ai/history');
      setHistory(res.data.data.insights || []);
      setAiStatus(res.data.data.aiStatus);
    } catch {
      // ignore initial history load issue
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  async function askQuestion(qText: string) {
    if (!qText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/ai/query', {
        question: qText,
        language: queryLang,
      });
      setAnswer(res.data.data);
      setQuestion('');
      await loadHistory();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    askQuestion(question);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                AI Business Insights Assistant
              </h1>
              <p className="text-xs text-slate-600">
                Grounded strictly in your authenticated business metrics. Supports English &amp; Hindi, and operates 100% deterministically even without external LLM API keys.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
              Engine:{' '}
              {aiStatus?.configuredProviders?.length
                ? aiStatus.configuredProviders.join(', ')
                : 'Deterministic Backend Analytics'}
            </span>
            <div className="flex rounded-lg border border-slate-200 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setQueryLang('en')}
                className={`px-2.5 py-1 rounded font-semibold ${
                  queryLang === 'en' ? 'bg-blue-700 text-white' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setQueryLang('hi')}
                className={`px-2.5 py-1 rounded font-semibold ${
                  queryLang === 'hi' ? 'bg-blue-700 text-white' : 'text-slate-600'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS[queryLang].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:border-blue-400 hover:bg-blue-50"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              queryLang === 'hi'
                ? 'अपने व्यापार से जुड़ा सवाल पूछें...'
                : 'Ask a question about sales, dead stock, restocking, or margins...'
            }
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask
          </button>
        </form>

        <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Read-only guardrails active: No unrestricted SQL execution, no fabricated metrics, and no autonomous price/stock edits.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}

      {answer && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-bold uppercase tracking-wider text-emerald-700">
              Verified Response ({answer.providerUsed})
            </span>
            <span>{answer.readOnlyNotice}</span>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-sm text-slate-900 leading-relaxed">
            {answer.answer}
          </pre>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Recent Insight Log</h2>
          <div className="space-y-3">
            {history.slice(0, 6).map((h) => (
              <div key={h.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-slate-800">{h.title}</span>
                  <span>
                    {h.language.toUpperCase()} • {h.provider}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-700">{h.summary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
