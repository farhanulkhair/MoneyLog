/** Fallback palette when a category has no valid hex color stored. */
export const CHART_SEGMENT_COLORS = [
  "#1f53aa",
  "#3f84c8",
  "#2a397a",
  "#0d9488",
  "#d97706",
  "#64748b",
  "#ea580c",
  "#0891b2",
  "#65a30d",
  "#db2777",
  "#dc2626",
  "#86b9e1",
  "#475569",
  "#24234c",
];

export function chartColorForIndex(index: number): string {
  return CHART_SEGMENT_COLORS[index % CHART_SEGMENT_COLORS.length];
}

export function normalizeHexColor(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = input.trim();
  if (!s) return null;
  if (!s.startsWith("#")) s = `#${s}`;
  if (/^#[0-9A-Fa-f]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9A-Fa-f]{3}$/.test(s)) {
    const r = s[1];
    const g = s[2];
    const b = s[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

/** Always prefer the category's chosen color; fall back to palette only if invalid/empty. */
export function resolveCategoryColor(
  categoryColor: string | null | undefined,
  fallbackIndex: number
): string {
  return normalizeHexColor(categoryColor) ?? chartColorForIndex(fallbackIndex);
}
