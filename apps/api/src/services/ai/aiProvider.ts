import { env } from '../../config/env.js';

export type AIProviderName = 'none' | 'openai' | 'gemini' | 'anthropic';

export interface AICompletionRequest {
  provider?: AIProviderName;
  systemPrompt: string;
  userPrompt: string;
}

export interface AICompletionResponse {
  providerUsed: AIProviderName;
  text: string | null;
  fallbackReason?: string;
}

export function resolveAvailableProvider(preferred?: AIProviderName): AIProviderName {
  const candidate = preferred || env.AI_DEFAULT_PROVIDER;
  if (candidate === 'openai' && env.OPENAI_API_KEY) return 'openai';
  if (candidate === 'gemini' && env.GEMINI_API_KEY) return 'gemini';
  if (candidate === 'anthropic' && env.ANTHROPIC_API_KEY) return 'anthropic';

  if (preferred && preferred !== 'none') return 'none';
  if (env.OPENAI_API_KEY) return 'openai';
  if (env.GEMINI_API_KEY) return 'gemini';
  if (env.ANTHROPIC_API_KEY) return 'anthropic';
  return 'none';
}

export async function generateAICompletion(
  req: AICompletionRequest
): Promise<AICompletionResponse> {
  const provider = resolveAvailableProvider(req.provider);
  if (provider === 'none') {
    return {
      providerUsed: 'none',
      text: null,
      fallbackReason: 'No external AI API key configured; using deterministic backend engine.',
    };
  }

  try {
    if (provider === 'openai') {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.2,
          messages: [
            { role: 'system', content: req.systemPrompt },
            { role: 'user', content: req.userPrompt },
          ],
        }),
      });
      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        error?: { message?: string };
      };
      if (!response.ok || !json.choices?.[0]?.message?.content) {
        throw new Error(json.error?.message || `OpenAI HTTP ${response.status}`);
      }
      return { providerUsed: 'openai', text: json.choices[0].message.content.trim() };
    }

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: req.userPrompt }] }],
          generationConfig: { temperature: 0.2 },
        }),
      });
      const json = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!response.ok || !text) {
        throw new Error(json.error?.message || `Gemini HTTP ${response.status}`);
      }
      return { providerUsed: 'gemini', text: text.trim() };
    }

    if (provider === 'anthropic') {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: env.ANTHROPIC_MODEL,
          max_tokens: 700,
          system: req.systemPrompt,
          messages: [{ role: 'user', content: req.userPrompt }],
        }),
      });
      const json = (await response.json()) as {
        content?: Array<{ text?: string }>;
        error?: { message?: string };
      };
      const text = json.content?.[0]?.text;
      if (!response.ok || !text) {
        throw new Error(json.error?.message || `Anthropic HTTP ${response.status}`);
      }
      return { providerUsed: 'anthropic', text: text.trim() };
    }
  } catch (err) {
    return {
      providerUsed: 'none',
      text: null,
      fallbackReason: err instanceof Error ? err.message : 'AI provider request failed.',
    };
  }

  return { providerUsed: 'none', text: null };
}
