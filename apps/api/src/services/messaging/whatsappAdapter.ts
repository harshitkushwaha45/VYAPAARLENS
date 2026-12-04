import { env } from '../../config/env.js';

export interface WhatsAppDispatchInput {
  toMobile: string;
  message: string;
  businessName: string;
}

export interface WhatsAppDispatchResult {
  mode: 'SIMULATED' | 'LIVE';
  delivered: boolean;
  providerMessageId?: string;
  error?: string;
}

export async function sendWhatsAppMessage(
  input: WhatsAppDispatchInput
): Promise<WhatsAppDispatchResult> {
  const isLiveConfigured =
    env.WHATSAPP_PROVIDER === 'whatsapp_cloud' &&
    Boolean(env.WHATSAPP_CLOUD_API_TOKEN) &&
    Boolean(env.WHATSAPP_PHONE_NUMBER_ID);

  if (!isLiveConfigured) {
    return {
      mode: 'SIMULATED',
      delivered: true,
      providerMessageId: `sim_wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  const normalizedPhone = input.toMobile.replace(/[^0-9]/g, '');
  const toE164 = normalizedPhone.length === 10 ? `91${normalizedPhone}` : normalizedPhone;

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_CLOUD_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toE164,
          type: 'text',
          text: { body: input.message },
        }),
      }
    );

    const data = (await response.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        mode: 'LIVE',
        delivered: false,
        error: data.error?.message || `WhatsApp Cloud API returned ${response.status}`,
      };
    }

    return {
      mode: 'LIVE',
      delivered: true,
      providerMessageId: data.messages?.[0]?.id,
    };
  } catch (err) {
    return {
      mode: 'LIVE',
      delivered: false,
      error: err instanceof Error ? err.message : 'WhatsApp network failure',
    };
  }
}
