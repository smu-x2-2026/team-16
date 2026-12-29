"use client";
import { useState } from "react";
import { formatDate, monthCells, toKey, WEEKDAYS, weekday } from "@/lib/date";
import { todosOn } from "@/lib/planner";
import { pickDate, useNow } from "@/lib/store";
import type { AppData } from "@/lib/types";
import Icon from "./Icon";

/** compact: 왼쪽 옆줄처럼 좁은 곳에 넣을 때. "오늘" 단추와 설명 줄을 뺀다(오늘로 가는 단추는 날짜 옆에 있다). */
export default function CalendarWidget({ data, date, compact = false }: { data: AppData; date: string; compact?: boolean }) {
  const today = toKey(useNow());
  // 고른 날짜가 바뀌면 그 달을 따라간다
  const [view, setView] = useState({ date, month: date.slice(0, 7) });
  if (view.date !== date) setView({ date, month: date.slice(0, 7) });
  const [year, month] = view.month.split("-").map(Number);
  const go = (n: number) => {
    const d = new Date(year, month - 1 + n, 1);
    setView({ date, month: toKey(d).slice(0, 7) });
  };
  const marks = (key: string) => [
    todosOn(data, key).length > 0 && { name: "할 일", cls: "bg-current" },
    data.schedule.some((s) => s.date === key) && { name: "일정", cls: "border border-current" },
    data.ddays.some((d) => d.date === key) && { name: "D-day", cls: "rotate-45 rounded-none! bg-current" },
  ].filter((v) => v !== false);

  return (
    <div className="flex h-full flex-col gap-1">
      <div className="flex items-center gap-1">
        <button className="icon-btn" aria-label="이전 달" onClick={() => go(-1)}><Icon name="left" /></button>
        <strong className={`text-center text-sm tabular-nums ${compact ? "min-w-0 flex-1" : "w-28 shrink-0"}`} aria-live="polite">{year}년 {month}월</strong>
        <button className="icon-btn" aria-label="다음 달" onClick={() => go(1)}><Icon name="right" /></button>
        {!compact && <button className="btn ml-auto" onClick={() => { pickDate(null); setView({ date, month: today.slice(0, 7) }); }}>오늘</button>}
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-bold text-muted" aria-hidden="true">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-7 gap-0.5 overflow-y-auto">
        {monthCells(year, month - 1).map((key, i) => {
          if (!key) return <span key={i} />;
          const m = marks(key);
          const on = key === date;
          return (
            <button key={key} aria-pressed={on} aria-current={key === today ? "date" : undefined} onClick={() => pickDate(key)}
              aria-label={[formatDate(key), key === today && "오늘", ...m.map((v) => `${v.name} 있음`)].filter(Boolean).join(", ")}
              className={`flex min-h-8 flex-col items-center justify-center rounded-lg text-[13px] tabular-nums focus-visible:outline-offset-[-2px]
                ${on ? "bg-accent font-bold text-on-accent" : "hover:bg-soft"} ${key === today ? "font-bold ring-2 ring-accent-ink ring-inset" : ""}
                ${!on && weekday(key) === 0 ? "text-danger" : ""}`}>
              {Number(key.slice(8))}
              <span className="flex h-1.5 items-center gap-0.5">{m.map((v) => <i key={v.name} className={`size-1.5 rounded-full ${v.cls}`} />)}</span>
            </button>
          );
        })}
      </div>
      {!compact && <p className="flex justify-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="flex items-center gap-1"><i className="size-1.5 rounded-full bg-current" />할 일</span>
        <span className="flex items-center gap-1"><i className="size-1.5 rounded-full border border-current" />일정</span>
        <span className="flex items-center gap-1"><i className="size-1.5 rotate-45 bg-current" />D-day</span>
      </p>}
    </div>
  );
}
