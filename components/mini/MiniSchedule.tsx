"use client";
import { toMinutes } from "@/lib/date";
import { update, useNow } from "@/lib/store";
import type { AppData, ScheduleItem } from "@/lib/types";
import Icon from "../Icon";

const toggle = (id: string) =>
  update((d) => ({ ...d, schedule: d.schedule.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) }));

const timeText = (s: ScheduleItem) => (s.start ? (s.end ? `${s.start}–${s.end}` : s.start) : "종일");

/** 작은 창의 일정: 오늘 일정을 시간 순서로 보고 체크하기만. 넣기와 고치기는 큰 화면에서 한다. */
export default function MiniSchedule({ data, date }: { data: AppData; date: string }) {
  const now = useNow();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const list = data.schedule.filter((s) => s.date === date)
    .sort((a, b) => (a.start ? toMinutes(a.start) : -1) - (b.start ? toMinutes(b.start) : -1));
  const isNow = (s: ScheduleItem) => !!s.start && toMinutes(s.start) <= nowMin && nowMin < (s.end ? toMinutes(s.end) : toMinutes(s.start) + 60);
  const next = list.find((s) => s.start && !s.done && toMinutes(s.start) > nowMin);

  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted">{list.length ? `오늘 일정 ${list.length}개` : "오늘 일정"}</p>
      <ul className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 py-0.5">
        {!list.length && <li className="empty py-2!">오늘 일정이 없어요.<br />큰 화면에서 넣을 수 있어요.</li>}
        {list.map((s) => (
          <li key={s.id} className={`row flex min-h-9 shrink-0 items-center gap-2 rounded-[10px] border px-2 py-1 ${isNow(s) ? "row-now border-accent-ink bg-soft" : "border-line bg-surface"}`}>
            <button role="checkbox" aria-checked={s.done} aria-label={`${s.title} 완료`} onClick={() => toggle(s.id)}
              className={`grid size-5 shrink-0 place-items-center rounded-(--mini-check) border-2 border-accent-ink ${s.done ? "bg-(--mini-check-on) text-(--mini-check-mark)" : "bg-(--mini-check-off)"}`}>
              {s.done && <Icon name="check" size={14} />}
            </button>
            <span className="min-w-0 flex-1">
              <span className={`block text-sm ${s.done ? "text-muted line-through" : ""}`}>{s.title}</span>
              <span className="block text-xs text-muted tabular-nums">{timeText(s)}{s.place && ` · ${s.place}`}</span>
            </span>
            {isNow(s) ? <span className="now-tag shrink-0 rounded-md bg-accent-ink px-1.5 py-0.5 text-xs font-bold text-surface">지금</span>
              : s === next && <span className="shrink-0 rounded-md bg-soft px-1.5 py-0.5 text-xs font-bold text-accent-ink">다음</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
