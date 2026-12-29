/** 지난 기록: 지우거나 정리한 할 일, 일정, 메모, D-day. 이 브라우저에 함께 저장하고, 오래된 것부터 버린다. */
import defaults from "@/data/defaults.json";
import type { AppData, PastItem } from "./types";

export const HISTORY = defaults.history;
export const KIND_NAMES: Record<PastItem["kind"], string> = { todo: "할 일", schedule: "일정", memo: "메모", dday: "D-day" };

const cut = (text: string) => (text.length > HISTORY.textMax ? `${text.slice(0, HISTORY.textMax)}… (뒤는 줄임)` : text);

/** 바꾸기 전과 뒤를 견주어 사라진 것을 찾는다 */
function gone(before: AppData, after: AppData): Omit<PastItem, "id" | "at">[] {
  const missing = <T extends { id: string }>(a: T[], b: T[]) => { const left = new Set(b.map((x) => x.id)); return a.filter((x) => !left.has(x.id)); };
  return [
    ...missing(before.todos, after.todos).map((t) => ({ kind: "todo" as const, text: t.text, date: t.date, done: t.done })),
    // 반복 할 일: 통째로 지웠거나, "이 날부터 모두" 지웠거나, 하루만 뺀 것
    ...before.rules.flatMap((r) => {
      const now = after.rules.find((x) => x.id === r.id);
      const item = (date: string | null, done: boolean) => ({ kind: "todo" as const, text: r.text, date, done });
      if (!now) return [item(null, false)];
      if (now.endDate !== r.endDate) return [item(now.endDate, false)];
      return now.skipDates.filter((d) => !r.skipDates.includes(d)).map((d) => item(d, r.doneDates.includes(d)));
    }),
    ...missing(before.schedule, after.schedule).map((s) => ({
      kind: "schedule" as const, text: [s.title, s.start && (s.end ? `${s.start}~${s.end}` : s.start), s.place].filter(Boolean).join(" · "), date: s.date, done: s.done,
    })),
    ...missing(before.memos, after.memos).filter((m) => m.text.trim()).map((m) => ({ kind: "memo" as const, text: m.text, date: m.date, done: false })),
    ...missing(before.ddays, after.ddays).map((d) => ({ kind: "dday" as const, text: d.title, date: d.date, done: false })),
  ];
}

/** 지우는 일을 하고, 지운 것을 지난 기록 맨 위에 적어 둔다 */
export function keepPast(before: AppData, after: AppData, at: number, newId: () => string): AppData {
  const items = gone(before, after).map((x) => ({ ...x, text: cut(x.text), id: newId(), at }));
  return items.length ? { ...after, history: [...items, ...after.history].slice(0, HISTORY.max) } : after;
}
