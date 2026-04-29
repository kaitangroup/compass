// Time / date formatting helpers
export function fmtTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function fmtDate(iso: string | Date, opts?: Intl.DateTimeFormatOptions): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString([], opts ?? { weekday: "long", month: "long", day: "numeric" });
}

export function fmtShortDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function ymd(d: Date | string): string {
  const dt = typeof d === "string" ? new Date(d) : d;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfDay(d: Date) {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}
export function endOfDay(d: Date) {
  const out = new Date(d);
  out.setHours(23, 59, 59, 999);
  return out;
}
export function startOfWeek(d: Date) {
  // week starts Monday
  const out = startOfDay(d);
  const dow = out.getDay(); // 0=Sun
  const offset = (dow + 6) % 7;
  out.setDate(out.getDate() - offset);
  return out;
}
export function endOfWeek(d: Date) {
  const out = startOfWeek(d);
  out.setDate(out.getDate() + 6);
  out.setHours(23, 59, 59, 999);
  return out;
}
export function startOfMonth(d: Date) {
  const out = new Date(d);
  out.setDate(1); out.setHours(0, 0, 0, 0);
  return out;
}
export function endOfMonth(d: Date) {
  const out = new Date(d);
  out.setMonth(out.getMonth() + 1, 0);
  out.setHours(23, 59, 59, 999);
  return out;
}

export function fmtDuration(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function fmtCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function relativeDay(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff <= 7) return target.toLocaleDateString([], { weekday: "long" });
  if (diff < 0 && diff >= -7) return target.toLocaleDateString([], { weekday: "long" });
  return target.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function priorityLabel(p: number): string {
  return ["—", "High", "Medium", "Low"][p] ?? String(p);
}
