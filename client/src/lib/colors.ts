// Curated category colors that meet AA contrast on both light and dark surfaces
export const CATEGORY_PALETTE = [
  "#1E3A8A", // navy
  "#0E7490", // teal
  "#047857", // emerald
  "#65A30D", // lime
  "#CA8A04", // gold
  "#D97706", // amber
  "#DC2626", // red
  "#DB2777", // pink
  "#7C3AED", // violet
  "#4F46E5", // indigo
  "#0EA5E9", // sky
  "#475569", // slate
];

// Compute relative luminance per WCAG
function relLum(hex: string): number {
  const m = hex.replace("#", "");
  const n = m.length === 3 ? m.split("").map(c => c + c).join("") : m;
  const r = parseInt(n.slice(0, 2), 16) / 255;
  const g = parseInt(n.slice(2, 4), 16) / 255;
  const b = parseInt(n.slice(4, 6), 16) / 255;
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

// Pick a foreground (white or near-black) that has the higher contrast ratio
export function readableTextOn(hex: string): string {
  const L = relLum(hex);
  return L > 0.45 ? "#0F172A" : "#FFFFFF";
}

// Lightly tint a category color for subtle backgrounds (e.g. card body)
export function tintBg(hex: string, alpha = 0.12): string {
  const m = hex.replace("#", "");
  const n = m.length === 3 ? m.split("").map(c => c + c).join("") : m;
  const r = parseInt(n.slice(0, 2), 16);
  const g = parseInt(n.slice(2, 4), 16);
  const b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function categoryById<T extends { id: number }>(arr: T[], id: number | null | undefined): T | undefined {
  return arr.find(c => c.id === id);
}
