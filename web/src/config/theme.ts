/**
 * Centralised brand theme. Change colours here (or from the admin panel →
 * Business Settings → Brand Colors) — no component hard-codes a brand colour.
 */
export interface ThemeColors {
  navy: string;
  blue: string;
  gold: string;
  background: string;
  text: string;
  muted: string;
}

export const DEFAULT_THEME: ThemeColors = {
  navy: "#0B132B", // Midnight Navy
  blue: "#2563EB", // Royal Blue
  gold: "#F4B740", // Premium Gold
  background: "#F8FAFC", // Soft White
  text: "#111827",
  muted: "#64748B",
};

const VAR_MAP: Record<keyof ThemeColors, string> = {
  navy: "--brand-navy",
  blue: "--brand-blue",
  gold: "--brand-gold",
  background: "--brand-surface",
  text: "--brand-ink",
  muted: "--brand-muted",
};

export function applyTheme(colors: ThemeColors, root: HTMLElement = document.documentElement) {
  (Object.keys(VAR_MAP) as (keyof ThemeColors)[]).forEach((k) => {
    if (/^#[0-9a-fA-F]{6}$/.test(colors[k])) root.style.setProperty(VAR_MAP[k], colors[k]);
  });
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", colors.navy);
}
