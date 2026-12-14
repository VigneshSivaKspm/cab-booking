import { defineSecret } from "firebase-functions/params";
import { isConfigured } from "../../lib/http";
import { NotConfiguredError } from "./email";

/** Meta WhatsApp Business Cloud API permanent token. Set to "unset" if unused. */
export const WHATSAPP_TOKEN = defineSecret("WHATSAPP_TOKEN");

/**
 * Sends an approved WhatsApp template message via the official Cloud API.
 * Business-initiated messages MUST use a template approved by Meta.
 * "sent" = accepted by the API; delivery/read receipts need the webhook
 * (not wired here), so we never claim "delivered".
 */
export async function sendWhatsappTemplate(opts: {
  phoneNumberId: string;
  toE164: string;
  templateName: string;
  language: string;
  bodyParams: string[];
}): Promise<{ providerId: string }> {
  const token = WHATSAPP_TOKEN.value();
  if (!isConfigured(token) || !isConfigured(opts.phoneNumberId) || !isConfigured(opts.templateName)) {
    throw new NotConfiguredError("WhatsApp");
  }
  const res = await fetch(`https://graph.facebook.com/v21.0/${opts.phoneNumberId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: opts.toE164.replace("+", ""),
      type: "template",
      template: {
        name: opts.templateName,
        language: { code: opts.language || "en" },
        components: opts.bodyParams.length
          ? [{ type: "body", parameters: opts.bodyParams.map((text) => ({ type: "text", text })) }]
          : [],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[] };
  if (!res.ok || !body.messages?.[0]?.id) {
    throw new Error(`WhatsApp provider rejected the request (HTTP ${res.status}).`);
  }
  return { providerId: body.messages[0].id };
}
