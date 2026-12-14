import { defineSecret } from "firebase-functions/params";
import { isConfigured } from "../../lib/http";
import { NotConfiguredError } from "./email";

/** MSG91 auth key. Set to "unset" if SMS is not used. */
export const MSG91_AUTH_KEY = defineSecret("MSG91_AUTH_KEY");

/**
 * Sends a DLT-registered template SMS through MSG91's Flow API.
 *
 * India requires: registered Principal Entity (PE), registered header /
 * sender ID, and a registered content template. Template variables are
 * passed as var1..varN in the order defined in the approved template.
 *
 * "sent" means the provider ACCEPTED the message. Handset delivery is only
 * known via MSG91 delivery reports (not wired here) — we never claim it.
 */
export async function sendTemplateSms(opts: {
  mobileE164: string;
  templateId: string;
  variables: string[];
}): Promise<{ providerId: string }> {
  const authKey = MSG91_AUTH_KEY.value();
  if (!isConfigured(authKey) || !isConfigured(opts.templateId)) throw new NotConfiguredError("SMS");

  const recipient: Record<string, string> = { mobiles: opts.mobileE164.replace("+", "") };
  opts.variables.forEach((v, i) => (recipient[`var${i + 1}`] = v));

  const res = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: { authkey: authKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ template_id: opts.templateId, recipients: [recipient] }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as { type?: string; message?: string };
  if (!res.ok || body.type !== "success") {
    throw new Error(`SMS provider rejected the request (HTTP ${res.status}).`);
  }
  return { providerId: String(body.message ?? "") };
}
