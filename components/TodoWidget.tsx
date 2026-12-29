"use client";
import { useRef, useState } from "react";
import { checkLength, checkText, LIMITS } from "@/lib/check";
import { clearDone, countAll, editTodo, postpone, removeTodo, todosOn, toggleTodo, type DayTodo } from "@/lib/planner";
import { newId } from "@/lib/storage";
import { discard, update } from "@/lib/store";
import { textOf, useKept } from "@/lib/useKept";
import type { AppData } from "@/lib/types";
import Icon from "./Icon";

const REPEAT = { once: "한 번", daily: "매일", weekly: "매주" } as const;

export default function TodoWidget({ data, date }: { data: AppData; date: string }) {
  // 쓰다 만 할 일은 새로고침해도 남는다
  const [draft, setDraft] = useKept<{ text: string; repeat: DayTodo["repeat"] }>("todo", { text: "", repeat: "once" },
    (v) => ({ text: textOf(v, "text"), repeat: (["daily", "weekly"] as const).find((r) => r === textOf(v, "repeat")) ?? "once" }), (v) => !v.text);
  const { text, repeat } = draft;
  const setText = (value: string) => setDraft((d) => ({ ...d, text: value }));
  const setRepeat = (value: DayTodo["repeat"]) => setDraft((d) => ({ ...d, repeat: value }));
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [editError, setEditError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const list = todosOn(data, date);
  const done = list.filter((t) => t.done).length;
  const movable = list.filter((t) => !t.done && t.repeat !== "daily").map((t) => t.id);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    const wrong = checkText(text, LIMITS.title, "할 일을 적어 주세요.");
    setError(wrong ?? "");
    if (wrong) return input.current?.focus();
    update((d) => repeat === "once"
      ? { ...d, todos: [...d.todos, { id: newId(), text: value, date, done: false }] }
      : { ...d, rules: [...d.rules, { id: newId(), text: value, repeat, startDate: date, endDate: null, doneDates: [], skipDates: [] }] });
    setText("");
  };
  const remove = (t: DayTodo, scope: "day" | "forward") => {
    discard((d) => removeTodo(d, t.id, date, scope), "할 일을 지웠어요");
    setAsking(null);
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-auto text-[13px] text-muted">{list.length}개 중 {done}개 완료</span>
        <button className="btn" disabled={!movable.length}
          onClick={() => update((d) => postpone(d, movable, date, newId), `${movable.length}개를 내일로 옮겼어요`)}>
          남은 일 내일로
        </button>
        <button className="btn" disabled={!done}
          onClick={() => discard((d) => clearDone(d, date), "완료한 일을 정리했어요")}>완료 정리</button>
      </div>
      <div className="bar h-1.5 shrink-0 overflow-hidden rounded-full bg-soft" aria-hidden="true">
        <div className="bar-fill h-full bg-accent transition-[width]" style={{ width: `${list.length ? (done / list.length) * 100 : 0}%` }} />
      </div>

      <ul className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-1 py-0.5">
        {!list.length && <li className="empty">아직 할 일이 없어요.<br />아래에 적고 Enter를 눌러 보세요.</li>}
        {list.map((t) => (
          <li key={t.id} className="row rounded-xl border border-line bg-surface py-1 pr-1 pl-2.5">
            <div className="flex min-h-8 items-center gap-2">
              <button role="checkbox" aria-checked={t.done} aria-label={`${t.text} 완료`}
                onClick={() => update((d) => toggleTodo(d, t.id, date))}
                className={`grid size-5 shrink-0 place-items-center rounded-md border-2 border-accent-ink ${t.done ? "bg-accent-ink text-surface" : "bg-surface"}`}>
                {t.done && <Icon name="check" size={14} />}
              </button>
              {editing === t.id ? (
                <input autoFocus className="field" aria-label="할 일 고치기" defaultValue={t.text} aria-invalid={!!editError}
                  onChange={(e) => setEditError(checkLength(e.currentTarget.value, LIMITS.title) ?? "")}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Enter" && !(e.currentTarget.value !== t.text && checkLength(e.currentTarget.value, LIMITS.title))) e.currentTarget.blur();
                    if (e.key === "Escape") { e.currentTarget.value = t.text; e.currentTarget.blur(); }
                  }}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim();
                    // 너무 길면 저장하지 않고 고치던 글을 그대로 둔다
                    if (v !== t.text && checkLength(v, LIMITS.title)) return;
                    setEditError("");
                    if (v && v !== t.text) update((d) => editTodo(d, t.id, v));
                    setEditing(null);
                  }} />
              ) : (
                <span className={`min-w-0 flex-1 text-sm ${t.done ? "text-muted line-through" : ""}`}>{t.text}</span>
              )}
              {t.repeat !== "once" && <span className="shrink-0 rounded-md bg-soft px-1.5 py-0.5 text-xs font-bold text-accent-ink">{REPEAT[t.repeat]}</span>}
              {editing !== t.id && (
                <span className="flex shrink-0">
                  {!t.done && t.repeat !== "daily" && (
                    <button className="icon-btn" aria-label={`${t.text} 내일로 미루기`} title="내일로 미루기"
                      onClick={() => update((d) => postpone(d, [t.id], date, newId), "내일로 옮겼어요")}><Icon name="next" size={16} /></button>
                  )}
                  <button className="icon-btn" aria-label={`${t.text} 고치기`} title="고치기" onClick={() => { setEditError(""); setEditing(t.id); }}><Icon name="edit" size={16} /></button>
                  <button className="icon-btn" aria-label={`${t.text} 지우기`} title="지우기" aria-expanded={t.repeat === "once" ? undefined : asking === t.id}
                    onClick={() => (t.repeat === "once" ? remove(t, "day") : setAsking(asking === t.id ? null : t.id))}><Icon name="trash" size={16} /></button>
                </span>
              )}
            </div>
            {editing === t.id && editError && <p role="alert" className="py-1 text-[13px] font-bold text-danger">{editError}</p>}
            {asking === t.id && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 pb-1">
                <span className="mr-auto text-[13px] text-muted">어디까지 지울까요?</span>
                <button className="btn" onClick={() => remove(t, "day")}>이 날만</button>
                <button className="btn" onClick={() => remove(t, "forward")}>이 날부터 모두</button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {error && <p role="alert" className="text-[13px] font-bold text-danger">{error}</p>}
      <form onSubmit={add} className="flex gap-1.5">
        <select className="field w-auto! shrink-0" aria-label="반복" value={repeat} onChange={(e) => setRepeat(e.target.value as DayTodo["repeat"])}>
          {Object.entries(REPEAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input ref={input} className="field" aria-label="새 할 일" placeholder="할 일 적고 Enter" value={text} aria-invalid={!!error}
          onChange={(e) => { setText(e.target.value); setError(checkLength(e.target.value, LIMITS.title) ?? ""); }} />
        {/* 첫 안내가 보이는 동안에는 가장 중요한 단추가 하나만 눈에 띄게, 글을 적기 전까지 색을 뺀다 */}
        <button className={`btn ${countAll(data) || text.trim() ? "btn-main" : ""}`} type="submit">추가</button>
      </form>
    </div>
  );
}
