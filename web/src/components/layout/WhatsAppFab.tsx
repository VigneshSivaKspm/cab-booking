import { MessageCircle } from "lucide-react";
import { useSettings } from "@/hooks/useSettings";
import { track } from "@/lib/analytics";
import { useDraft } from "@/lib/draftStore";
import { buildEnquiryMessage, whatsappUrl } from "@/lib/whatsapp";

/** Floating WhatsApp button — rendered ONLY when a valid WhatsApp number is configured. */
export function WhatsAppFab() {
  const { hasWhatsapp, settings } = useSettings();
  const draft = useDraft();
  if (!hasWhatsapp) return null;
  const url = whatsappUrl(settings.contact.whatsapp, buildEnquiryMessage(draft.values));
  return (
    <a
      href={url}
      onClick={() => track("whatsapp_cta_clicked", { source: "floating_button" })}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp (opens in a new tab)"
      className="no-print fixed bottom-20 right-4 z-40 grid size-14 place-items-center rounded-full bg-[#1FA855] text-white shadow-lift transition hover:scale-105 hover:bg-[#178a45] active:scale-95 md:bottom-6 md:right-6"
    >
      <MessageCircle aria-hidden="true" className="size-7" />
    </a>
  );
}
