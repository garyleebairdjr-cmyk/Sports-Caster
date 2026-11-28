export const ymd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

export function parseYmd(s: string | null | undefined): Date | undefined {
  if (!s || !/^\d{8}$/.test(s)) return undefined;
  return new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8));
}

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const sameDay = (a: Date, b: Date) => ymd(a) === ymd(b);

/** Football "week" window: Tuesday → following Monday containing `d`. */
export function weekWindow(d: Date): [Date, Date] {
  const day = d.getDay(); // 0 Sun … 6 Sat
  const offset = (day + 7 - 2) % 7; // days since Tuesday
  const start = addDays(d, -offset);
  return [start, addDays(start, 6)];
}

export function dayLabel(d: Date, now = new Date()) {
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, addDays(now, -1))) return 'Yesterday';
  if (sameDay(d, addDays(now, 1))) return 'Tomorrow';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  new Date(iso).toLocaleDateString(undefined, opts);

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function timeAgo(iso?: string) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export const fmtInt = (n?: number) => (n == null ? '–' : n.toLocaleString());
