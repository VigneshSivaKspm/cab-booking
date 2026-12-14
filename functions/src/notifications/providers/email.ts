import { defineSecret } from "firebase-functions/params";
import { isConfigured } from "../../lib/http";

/** SMTP connection URL, e.g. smtps://user:pass@smtp.example.com:465. Set to "unset" if unused. */
export const SMTP_URL = defineSecret("SMTP_URL");

export class NotConfiguredError extends Error {
  constructor(channel: string) {
    super(`${channel} provider is not configured`);
    this.name = "NotConfiguredError";
  }
}

export async function sendEmail(opts: { from: string; to: string; subject: string; text: string }) {
  const url = SMTP_URL.value();
  if (!isConfigured(url) || !isConfigured(opts.from)) throw new NotConfiguredError("Email");
  // Lazy import keeps cold starts of unrelated functions fast
  const nodemailer = (await import("nodemailer")).default;
  const transport = nodemailer.createTransport(url);
  const info = await transport.sendMail({
    from: opts.from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
  });
  return { providerId: String(info.messageId ?? "") };
}
