export const IST = "Asia/Kolkata";

const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "2-digit", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: true });
const timeSecFmt = new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
const isoDateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" });

export const formatDate = (d: string | Date | null | undefined) => (d ? dateFmt.format(new Date(d)) : "—");
export const formatTime = (d: string | Date | null | undefined) => (d ? timeFmt.format(new Date(d)).toUpperCase() : "—");
export const formatTimeSeconds = (d: string | Date | null | undefined) => (d ? timeSecFmt.format(new Date(d)).toUpperCase() : "—");
export const formatDateTime = (d: string | Date | null | undefined) => (d ? `${formatDate(d)}, ${formatTime(d)}` : "—");

/** YYYY-MM-DD for "today" in India. */
export const todayIST = (base: Date = new Date()) => isoDateFmt.format(base);

export function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Formats a plain date string (YYYY-MM-DD) without timezone drift. */
export const formatPlainDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`)) : "—";
