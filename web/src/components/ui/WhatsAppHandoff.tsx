import type { ReactNode } from "react";
import { MessageCircle } from "lucide-react";

/**
 * Shown after WhatsApp has been opened. Nothing reaches the business until the
 * visitor presses Send there, so this must never claim that anything was received.
 */
export function WhatsAppHandoff({ url, children }: { url: string; children?: ReactNode }) {
  return (
    <div role="status" className="rounded-2xl bg-emerald-50 p-5 text-emerald-900">
      <MessageCircle aria-hidden="true" className="size-7" />
      <p className="mt-2 font-bold">Now press Send in WhatsApp.</p>
      <p className="mt-1 text-sm">Your details are filled in, but we only receive them once you send the message.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
          Open WhatsApp again
        </a>
        {children}
      </div>
    </div>
  );
}
