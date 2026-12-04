import { env } from '../../config/env.js';

export async function triggerN8nWebhook(
  workflowSlug: string,
  payload: Record<string, unknown>
): Promise<{ mode: 'SIMULATED' | 'LIVE'; ok: boolean; detail?: string }> {
  if (!env.N8N_WEBHOOK_BASE_URL) {
    return {
      mode: 'SIMULATED',
      ok: true,
      detail: 'N8N_WEBHOOK_BASE_URL not configured; logged locally for development.',
    };
  }

  const base = env.N8N_WEBHOOK_BASE_URL.replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/${workflowSlug}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.N8N_API_KEY ? { 'X-N8N-API-KEY': env.N8N_API_KEY } : {}),
      },
      body: JSON.stringify(payload),
    });
    return {
      mode: 'LIVE',
      ok: res.ok,
      detail: `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      mode: 'LIVE',
      ok: false,
      detail: err instanceof Error ? err.message : 'n8n webhook unreachable',
    };
  }
}
