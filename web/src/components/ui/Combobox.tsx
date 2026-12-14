import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { Check, ChevronDown, MapPin, Search } from "lucide-react";
import { cx } from "@/lib/format";

export interface ComboOption {
  value: string;
  label: string;
}

interface Props {
  id: string;
  options: readonly ComboOption[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder: string;
  emptyText?: string;
  invalid?: boolean;
  describedBy?: string;
  /** Optional leading icon */
  icon?: "pin" | "search";
}

/**
 * Searchable select that ONLY allows values from `options` (WAI-ARIA 1.2
 * combobox with listbox popup). Typing filters; free text can never become
 * the value — blurring restores the last valid selection.
 */
export function Combobox({ id, options, value, onChange, onBlur, placeholder, emptyText = "No matching city", invalid, describedBy, icon = "pin" }: Props) {
  const listId = useId();
  const selected = options.find((o) => o.value === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => setActive(0), [query, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function close(commitBlur: boolean) {
    setOpen(false);
    setQuery("");
    if (commitBlur) onBlur?.();
  }

  function choose(o: ComboOption) {
    onChange(o.value);
    close(true);
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) setOpen(true);
        else setActive((i) => Math.min(i + 1, filtered.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        if (!open) setOpen(true);
        else setActive((i) => Math.max(i - 1, 0));
        break;
      case "Home":
        if (open) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case "End":
        if (open) {
          e.preventDefault();
          setActive(filtered.length - 1);
        }
        break;
      case "Enter":
        if (open) {
          e.preventDefault();
          const o = filtered[active];
          if (o) choose(o);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close(false);
        }
        break;
      case "Tab":
        if (open) close(true);
        break;
    }
  }

  const Icon = icon === "pin" ? MapPin : Search;
  const activeId = open && filtered[active] ? `${listId}-opt-${active}` : undefined;

  return (
    <div ref={wrapRef} className="relative">
      <Icon aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
      <input
        id={id}
        type="text"
        role="combobox"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cx("input pl-10 pr-10", !open && selected && "font-medium")}
        placeholder={selected && !open ? selected.label : placeholder}
        value={open ? query : selected?.label ?? ""}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKey}
        onBlur={(e) => {
          // keep open while interacting with the list
          if (!wrapRef.current?.contains(e.relatedTarget as Node)) close(true);
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={open ? "Close city list" : "Open city list"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setOpen((o) => !o);
          (document.getElementById(id) as HTMLInputElement | null)?.focus();
        }}
        className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-navy/5"
      >
        <ChevronDown aria-hidden="true" className={cx("size-[18px] transition-transform", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <m.ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Pickup cities"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="absolute inset-x-0 top-full z-40 mt-2 max-h-64 overflow-auto overscroll-contain rounded-xl border border-line bg-white p-1.5 shadow-lift"
          >
            {filtered.length === 0 && <li className="px-3 py-3 text-sm text-muted" role="presentation">{emptyText}</li>}
            {filtered.map((o, i) => {
              const isSel = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o)}
                  onMouseMove={() => setActive(i)}
                  className={cx(
                    "flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-[15px]",
                    i === active ? "bg-blue-tint text-navy" : "text-ink",
                    isSel && "font-semibold",
                  )}
                >
                  <span>{o.label}</span>
                  {isSel && <Check aria-hidden="true" className="size-4 text-blue" />}
                </li>
              );
            })}
          </m.ul>
        )}
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">
        {open ? `${filtered.length} ${filtered.length === 1 ? "city" : "cities"} available` : ""}
      </span>
    </div>
  );
}
