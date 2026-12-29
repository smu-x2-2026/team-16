/**
 * 예시 데이터로 체험하기. 주소 끝에 ?demo=1 을 붙여 열면 data/demo.json의 내용으로 화면을 채운다.
 * 체험 중에 바꾼 것은 화면에만 있고 저장하지 않는다. 그래서 쓰던 사람의 할 일과 메모를 건드리지 않는다.
 */
import demo from "@/data/demo.json";
import { addDays } from "./date";
import { emptyData } from "./storage";
import type { AppData } from "./types";

/** page: 체험 화면(안내 띠를 보여 준다) · embed: 소개 화면 안에 끼워 넣은 미리 보기(안내 띠 없이) */
export type DemoMode = "page" | "embed" | null;

export function demoMode(search: string): DemoMode {
  const value = new URLSearchParams(search).get("demo");
  return value === null ? null : value === "embed" ? "embed" : "page";
}

/** 오늘 날짜에 맞춘 예시 내용 */
export function demoData(today: string): AppData {
  const data = emptyData();
  const day = (n: number) => addDays(today, n);
  data.todos = demo.todos.map((t, i) => ({ id: `demo-todo-${i}`, text: t.text, date: day(t.day), done: t.done }));
  data.rules = demo.rules.map((r, i) => ({
    id: `demo-rule-${i}`, text: r.text, repeat: r.repeat === "weekly" ? "weekly" : "daily",
    startDate: today, endDate: null, doneDates: [], skipDates: [],
  }));
  data.schedule = demo.schedule.map((s, i) => ({
    id: `demo-schedule-${i}`, title: s.title, date: day(s.day), start: s.start, end: s.end, place: s.place, done: false,
  }));
  data.memos = demo.memos.map((m, i) => ({ id: `demo-memo-${i}`, text: m.text, date: m.daily ? today : null, updatedAt: demo.memos.length - i }));
  data.ddays = demo.ddays.map((d, i) => ({ id: `demo-dday-${i}`, title: d.title, date: day(d.day), pinned: false }));
  return data;
}

/**
 * 체험 화면, 내 화면, 소개 화면 사이를 오갈 때는 화면을 새로 연다.
 * 화면을 새로 열지 않으면 먼저 열려 있던 내용(예시 내용이나 내 내용)이 그대로 남아 둘이 섞인다.
 */
export function reopen(path: "/" | "/intro" | "/?demo=1") {
  window.location.assign(path);
}
