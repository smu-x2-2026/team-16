export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** 날짜끼리만 계산하므로 시간대 영향이 없는 UTC로 바꾼다 */
function utc(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
export function isDateKey(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = utc(v);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}
export function isTime(v: unknown): v is string {
  return typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}
export function addDays(key: string, n: number): string {
  return new Date(utc(key) + n * DAY_MS).toISOString().slice(0, 10);
}
export function weekday(key: string): number {
  return new Date(utc(key)).getUTCDay();
}
export function diffDays(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / DAY_MS);
}
export function formatDate(key: string): string {
  const [, m, d] = key.split("-").map(Number);
  return `${m}월 ${d}일 ${WEEKDAYS[weekday(key)]}요일`;
}
export function formatDday(diff: number): string {
  if (diff === 0) return "D-Day";
  return diff > 0 ? `D-${diff}` : `D+${-diff}`;
}
export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
export function fromMinutes(min: number): string {
  const v = Math.max(0, Math.min(23 * 60 + 59, min));
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}
/** 달력 칸. 앞쪽 빈칸은 null */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = `${year}-${pad(month + 1)}-01`;
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return [
    ...Array<null>(weekday(first)).fill(null),
    ...Array.from({ length: count }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`),
  ];
}
export function goalText(goal: string, nowMin: number): string {
  const left = toMinutes(goal) - nowMin;
  if (left <= 0) return "목표 시각이 지났어요";
  const h = Math.floor(left / 60);
  const m = left % 60;
  return [h && `${h}시간`, m && `${m}분`].filter(Boolean).join(" ") + " 남음";
}
