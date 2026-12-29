"use client";
import { todosOn, toggleTodo } from "@/lib/planner";
import { update } from "@/lib/store";
import type { AppData } from "@/lib/types";
import Icon from "../Icon";

const REPEAT = { daily: "매일", weekly: "매주" } as const;

/** 작은 창의 할 일: 보고 체크하기만. 넣기·고치기·지우기는 큰 화면에서 한다. */
export default function MiniTodo({ data, date }: { data: AppData; date: string }) {
  const list = todosOn(data, date);
  const done = list.filter((t) => t.done).length;

  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted">{list.length}개 중 {done}개 완료</p>
      <ul className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 py-0.5">
        {!list.length && <li className="empty py-2!">오늘 할 일이 없어요.<br />큰 화면에서 넣을 수 있어요.</li>}
        {list.map((t) => (
          <li key={t.id} className="row flex min-h-8 shrink-0 items-center gap-2 rounded-[10px] border border-line bg-surface px-2 py-1">
            <button role="checkbox" aria-checked={t.done} aria-label={`${t.text} 완료`}
              onClick={() => update((d) => toggleTodo(d, t.id, date))}
              className={`grid size-5 shrink-0 place-items-center rounded-(--mini-check) border-2 border-accent-ink ${t.done ? "bg-(--mini-check-on) text-(--mini-check-mark)" : "bg-(--mini-check-off)"}`}>
              {t.done && <Icon name="check" size={14} />}
            </button>
            <span className={`min-w-0 flex-1 text-sm ${t.done ? "text-muted line-through" : ""}`}>{t.text}</span>
            {t.repeat !== "once" && <span className="shrink-0 rounded-md bg-soft px-1.5 py-0.5 text-xs font-bold text-accent-ink">{REPEAT[t.repeat]}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
