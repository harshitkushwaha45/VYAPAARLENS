import { env } from '../../config/env.js';

export interface EmailDispatchInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface EmailDispatchResult {
  mode: 'SIMULATED' | 'LIVE';
  delivered: boolean;
  providerMessageId?: string;
  error?: string;
}

export async function sendEmailMessage(input: EmailDispatchInput): Promise<EmailDispatchResult> {
  const isResendLive = env.EMAIL_PROVIDER === 'resend' && Boolean(env.RESEND_API_KEY);

  if (!isResendLive) {
    return {
      mode: 'SIMULATED',
      delivered: true,
      providerMessageId: `sim_email_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    const data = (await response.json()) as { id?: string; message?: string };
    if (!response.ok) {
      return {
        mode: 'LIVE',
        delivered: false,
        error: data.message || `Resend returned ${response.status}`,
      };
    }

    return {
      mode: 'LIVE',
      delivered: true,
      providerMessageId: data.id,
    };
  } catch (err) {
    return {
      mode: 'LIVE',
      delivered: false,
      error: err instanceof Error ? err.message : 'Email network error',
    };
  }
}
