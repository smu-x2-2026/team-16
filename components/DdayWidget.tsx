"use client";
import { useState } from "react";
import { checkDay, checkText, LIMITS } from "@/lib/check";
import { diffDays, formatDate, formatDday, toKey } from "@/lib/date";
import { newId } from "@/lib/storage";
import { discard, update, useNow } from "@/lib/store";
import type { AppData } from "@/lib/types";
import { textOf, useKept } from "@/lib/useKept";
import Icon from "./Icon";

export default function DdayWidget({ data }: { data: AppData }) {
  const today = toKey(useNow());
  const [past, setPast] = useState(false);
  // 쓰다 만 D-day도 새로고침해도 남는다
  const [draft, setDraft] = useKept("dday", { title: "", day: "" }, (v) => ({ title: textOf(v, "title"), day: textOf(v, "day") }), (v) => !v.title && !v.day);
  const { title, day } = draft;
  const setTitle = (value: string) => setDraft((d) => ({ ...d, title: value }));
  const setDay = (value: string) => setDraft((d) => ({ ...d, day: value }));
  const [error, setError] = useState("");
  const all = data.ddays.map((d) => ({ ...d, diff: diffDays(today, d.date) }));
  const groups = { up: all.filter((d) => d.diff >= 0), past: all.filter((d) => d.diff < 0) };
  const list = (past ? groups.past : groups.up)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Math.abs(a.diff) - Math.abs(b.diff));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const wrong = checkText(title, LIMITS.dday, "D-day 이름을 적어 주세요.") ?? checkDay(day);
    setError(wrong ?? "");
    if (wrong) return;
    update((d) => ({ ...d, ddays: [...d.ddays, { id: newId(), title: title.trim(), date: day, pinned: false }] }));
    setPast(day < today);
    setTitle("");
    setDay("");
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex gap-1.5">
        <button className={`btn ${past ? "" : "btn-on"}`} aria-pressed={!past} onClick={() => setPast(false)}>다가오는 날 {groups.up.length}</button>
        <button className={`btn ${past ? "btn-on" : ""}`} aria-pressed={past} onClick={() => setPast(true)}>지난 날 {groups.past.length}</button>
      </div>
      <ul className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-1 py-0.5">
        {!list.length && <li className="empty">{past ? "지난 날이 없어요." : "기다리는 날이나 마감일을 넣어 보세요."}</li>}
        {list.map((d) => (
          <li key={d.id} className={`row flex items-center gap-2 rounded-xl border bg-surface py-1 pr-1 pl-2.5 ${d.pinned ? "border-accent-ink" : "border-line"}`}>
            <b className="min-w-14 shrink-0 text-[17px] text-accent-ink tabular-nums">{formatDday(d.diff)}</b>
            <span className="min-w-0 flex-1 text-sm leading-tight">{d.title}<small className="block text-xs text-muted">{formatDate(d.date)}</small></span>
            <button className={`btn ${d.pinned ? "btn-on" : ""}`} aria-pressed={d.pinned}
              onClick={() => update((s) => ({ ...s, ddays: s.ddays.map((x) => (x.id === d.id ? { ...x, pinned: !x.pinned } : x)) }))}>맨 위로</button>
            <button className="icon-btn" aria-label={`${d.title} 지우기`} title="지우기"
              onClick={() => discard((s) => ({ ...s, ddays: s.ddays.filter((x) => x.id !== d.id) }), "D-day를 지웠어요")}><Icon name="trash" size={16} /></button>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-[13px] font-bold text-danger">{error}</p>}
      <form noValidate onSubmit={add} className="flex flex-wrap gap-1.5">
        <input required className="field flex-[2_1_120px]" aria-label="D-day 이름" placeholder="이름 (예: 과제 마감)" value={title} onChange={(e) => { setTitle(e.target.value); setError(""); }} />
        <input required type="date" className="field flex-[1_1_120px]" aria-label="날짜" max="9999-12-31" value={day} onChange={(e) => { setDay(e.target.value); setError(""); }} />
        <button className="btn btn-main" type="submit">추가</button>
      </form>
    </div>
  );
}
