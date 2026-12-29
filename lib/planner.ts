import { addDays, weekday } from "./date";
import type { AppData, RepeatRule } from "./types";

export interface DayTodo {
  id: string; text: string; done: boolean;
  repeat: "once" | "daily" | "weekly";
}

type Lists = Pick<AppData, "todos" | "rules">;

export function ruleAppliesOn(r: RepeatRule, date: string): boolean {
  if (date < r.startDate) return false;
  if (r.endDate && date >= r.endDate) return false;
  if (r.skipDates.includes(date)) return false;
  return r.repeat === "daily" || weekday(r.startDate) === weekday(date);
}

export function todosOn(data: Lists, date: string): DayTodo[] {
  return [
    ...data.rules.filter((r) => ruleAppliesOn(r, date)).map((r) => ({
      id: r.id, text: r.text, done: r.doneDates.includes(date), repeat: r.repeat,
    })),
    ...data.todos.filter((t) => t.date === date).map((t) => ({
      id: t.id, text: t.text, done: t.done, repeat: "once" as const,
    })),
  ];
}

export function toggleTodo<T extends Lists>(data: T, id: string, date: string): T {
  return {
    ...data,
    todos: data.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    rules: data.rules.map((r) => r.id !== id ? r : {
      ...r,
      doneDates: r.doneDates.includes(date) ? r.doneDates.filter((d) => d !== date) : [...r.doneDates, date],
    }),
  };
}

export function editTodo<T extends Lists>(data: T, id: string, text: string): T {
  return {
    ...data,
    todos: data.todos.map((t) => (t.id === id ? { ...t, text } : t)),
    rules: data.rules.map((r) => (r.id === id ? { ...r, text } : r)),
  };
}

/** 반복 할 일은 "이 날만" 또는 "이 날부터 계속" 지운다. 지난 기록은 남긴다. */
export function removeTodo<T extends Lists>(data: T, id: string, date: string, scope: "day" | "forward" = "day"): T {
  return {
    ...data,
    todos: data.todos.filter((t) => t.id !== id),
    rules: data.rules.flatMap((r) => {
      if (r.id !== id) return [r];
      if (scope === "day") return [{ ...r, skipDates: [...r.skipDates, date] }];
      return date <= r.startDate ? [] : [{ ...r, endDate: date }];
    }),
  };
}

/** 내일로 미루기. 매일 반복은 내일도 나오므로 그대로 둔다. */
export function postpone<T extends Lists>(data: T, ids: string[], date: string, newId: () => string): T {
  const next = addDays(date, 1);
  const weekly = data.rules.filter((r) => ids.includes(r.id) && r.repeat === "weekly");
  return {
    ...data,
    todos: [
      ...data.todos.map((t) => (ids.includes(t.id) && t.date === date ? { ...t, date: next } : t)),
      ...weekly.map((r) => ({ id: newId(), text: r.text, date: next, done: false })),
    ],
    rules: data.rules.map((r) => (weekly.includes(r) ? { ...r, skipDates: [...r.skipDates, date] } : r)),
  };
}

export function clearDone<T extends Lists>(data: T, date: string): T {
  return {
    ...data,
    todos: data.todos.filter((t) => !(t.date === date && t.done)),
    rules: data.rules.map((r) =>
      r.doneDates.includes(date) && ruleAppliesOn(r, date) ? { ...r, skipDates: [...r.skipDates, date] } : r),
  };
}

/** 적어 둔 것이 모두 몇 개인지. 0이면 처음 온 사람으로 보고 첫 안내를 보여 준다. */
export const countAll = (d: AppData): number =>
  d.todos.length + d.rules.length + d.schedule.length + d.memos.length + d.ddays.length;
