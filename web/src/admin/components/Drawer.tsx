import { ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Right-hand slide-over on the native <dialog> element (focus trap + Esc handled by the browser). */
export function Drawer({ open, onClose, title, subtitle, children }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
    } else if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby="drawer-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className="print-area m-0 ml-auto h-dvh max-h-none w-full max-w-2xl bg-surface p-0 text-ink shadow-lift backdrop:bg-navy/50 open:animate-[fade-in_.18s_ease-out]"
    >
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line bg-white px-5 py-4">
            <div className="min-w-0">
              <h2 id="drawer-title" className="truncate font-mono text-lg font-bold tracking-wide text-navy">
                {title}
              </h2>
              {subtitle && <div className="mt-1">{subtitle}</div>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close panel" className="no-print grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-navy/5">
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
