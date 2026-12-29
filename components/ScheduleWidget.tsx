"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import defaults from "@/data/defaults.json";
import { checkLength, checkText, checkTimes, LIMITS } from "@/lib/check";
import { fromMinutes, isDateKey, toKey, toMinutes } from "@/lib/date";
import { hourRange, layoutBlocks } from "@/lib/timeline";
import { newId } from "@/lib/storage";
import { discard, pickDate, update, useNow } from "@/lib/store";
import type { AppData, ScheduleItem } from "@/lib/types";
import { textOf, useKept } from "@/lib/useKept";
import Icon from "./Icon";

const { startHour, endHour, hourHeight, minMinutes } = defaults.timeline;
type Draft = Omit<ScheduleItem, "id" | "date" | "done"> & { id: string | null };

const blank = (start = "10:00"): Draft =>
  ({ id: null, title: "", start, end: fromMinutes(toMinutes(start) + 60), place: "" });

function Check({ item }: { item: ScheduleItem }) {
  const toggle = () =>
    update((d) => ({ ...d, schedule: d.schedule.map((s) => (s.id === item.id ? { ...s, done: !s.done } : s)) }));
  return (
    <button role="checkbox" aria-checked={item.done} aria-label={`${item.title} 완료`} onClick={toggle}
      className={`grid size-5 shrink-0 place-items-center rounded-md border-2 border-accent-ink ${item.done ? "bg-accent-ink text-surface" : "bg-surface"}`}>
      {item.done && <Icon name="check" size={14} />}
    </button>
  );
}

export default function ScheduleWidget({ data, date }: { data: AppData; date: string }) {
  // 쓰다 만 일정은 새로고침해도 남는다. 어느 날에 쓰던 것인지도 함께 맡아 두었다가 그 날로 돌아간다.
  const [kept, setKept] = useKept<{ draft: Draft; date: string } | null>("schedule", null, (v) => {
    const d = (v as { draft?: unknown } | null)?.draft;
    const day = textOf(v, "date");
    if (!d || !isDateKey(day)) return null;
    const id = textOf(d, "id");
    const time = (name: "start" | "end") => ((d as Record<string, unknown>)[name] === null ? null : textOf(d, name));
    return { date: day, draft: { id: data.schedule.some((s) => s.id === id) ? id : null, title: textOf(d, "title"), place: textOf(d, "place"), start: time("start"), end: time("end") } };
  }, (v) => !v || (!v.draft.id && !v.draft.title.trim() && !v.draft.place.trim()));
  const draft = kept?.draft ?? null;
  const setDraft = (d: Draft | null) => setKept(d && { draft: d, date });
  const [restored, setRestored] = useState(!!kept);
  const back = useRef(!!kept && kept.date !== date);
  useEffect(() => {
    if (!kept || kept.date === date) { back.current = false; return; }
    // 화면을 열었을 때는 쓰던 날로 돌아가고, 쓰는 중에 날짜를 옮기면 새 날짜를 맡아 둔다
    if (back.current) pickDate(kept.date); else setKept({ ...kept, date });
  }, [kept, date, setKept]);
  const [error, setError] = useState("");
  const now = useNow();
  const scroller = useRef<HTMLDivElement>(null);

  const items = useMemo(() => data.schedule.filter((s) => s.date === date), [data.schedule, date]);
  const allDay = items.filter((s) => !s.start);
  const blocks = useMemo(() => layoutBlocks(items, minMinutes), [items]);
  const [from, to] = hourRange(blocks, startHour, endHour);
  const isToday = toKey(now) === date;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const y = (min: number) => ((min - from * 60) / 60) * hourHeight;

  // 날짜를 바꾸면 지금 시각(오늘) 또는 첫 일정이 보이게 내린다
  const target = isToday ? nowMin : blocks[0]?.startMin ?? from * 60;
  const targetRef = useRef(0);
  useEffect(() => { targetRef.current = Math.max(0, y(target) - hourHeight); });
  useEffect(() => { scroller.current?.scrollTo({ top: targetRef.current }); }, [date]);

  const open = (d: Draft) => { setError(""); setRestored(false); setDraft(d); };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const title = draft.title.trim();
    const place = checkLength(draft.place, LIMITS.place);
    const wrong = checkText(title, LIMITS.title, "제목을 적어 주세요.") ?? checkTimes(draft.start, draft.end) ?? (place && `장소는 ${place}`);
    if (wrong) return setError(wrong);
    const value = { title, start: draft.start || null, end: (draft.start && draft.end) || null, place: draft.place.trim() };
    update((d) => ({
      ...d,
      schedule: draft.id
        ? d.schedule.map((s) => (s.id === draft.id ? { ...s, ...value } : s))
        : [...d.schedule, { id: newId(), date, done: false, ...value }],
    }));
    setDraft(null);
  };
  const remove = (id: string) => {
    discard((d) => ({ ...d, schedule: d.schedule.filter((s) => s.id !== id) }), "일정을 지웠어요");
    setDraft(null);
  };
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex items-center">
        <span className="mr-auto text-[13px] text-muted">{items.length ? `일정 ${items.length}개` : "일정이 없어요. 시간을 눌러 넣어 보세요."}</span>
        <button className="btn" onClick={() => open(blank())}><Icon name="plus" size={14} />일정</button>
      </div>

      {draft && (
        <form noValidate onSubmit={save} className="pop flex flex-col gap-1.5 rounded-xl bg-soft p-2"
          onKeyDown={(e) => { if (e.key === "Escape") setDraft(null); }}>
          <input key={draft.id ?? "new"} autoFocus={!restored} className="field" aria-label="일정 제목" placeholder="일정 제목" value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <label className="flex items-center gap-1.5 text-[13px]">
            <input type="checkbox" className="check" checked={draft.start === null}
              onChange={(e) => setDraft(e.target.checked ? { ...draft, start: null, end: null } : { ...draft, start: "10:00", end: "11:00" })} />
            하루 종일
          </label>
          {draft.start !== null && (
            <div className="flex items-center gap-1.5">
              <input type="time" required className="field" aria-label="시작" value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
              <span aria-hidden="true">~</span>
              <input type="time" required className="field" aria-label="끝" value={draft.end ?? ""} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
            </div>
          )}
          <input className="field" aria-label="장소" placeholder="장소 (안 적어도 돼요)" value={draft.place}
            onChange={(e) => setDraft({ ...draft, place: e.target.value })} />
          {error && <p role="alert" className="text-[13px] font-bold text-danger">{error}</p>}
          <div className="flex gap-1.5">
            {draft.id && <button type="button" className="btn text-danger" onClick={() => remove(draft.id!)}>지우기</button>}
            <button type="button" className="btn ml-auto" onClick={() => setDraft(null)}>취소</button>
            <button type="submit" className="btn btn-main">{draft.id ? "고치기" : "저장"}</button>
          </div>
        </form>
      )}

      {allDay.length > 0 && (
        <ul className="flex max-h-24 shrink-0 flex-col gap-1 overflow-y-auto">
          {allDay.map((s) => (
            <li key={s.id} className="ev flex items-center gap-2 rounded-lg bg-soft px-2 py-1 text-[13px]">
              <Check item={s} />
              <button className={`min-w-0 flex-1 truncate text-left ${s.done ? "line-through" : ""}`} onClick={() => open(s)}>
                <b>종일</b> {s.title}{s.place && ` · ${s.place}`}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div ref={scroller} className="relative min-h-24 flex-1 overflow-y-auto">
        <div className="relative mt-2" style={{ height: (to - from) * hourHeight }}>
          {Array.from({ length: to - from }, (_, i) => from + i).map((h) => (
            <button key={h} aria-label={`${h}시에 일정 넣기`} onClick={() => open(blank(fromMinutes(h * 60)))}
              className="group absolute inset-x-0 flex items-start focus-visible:outline-offset-[-2px]" style={{ top: (h - from) * hourHeight, height: hourHeight }}>
              <span className="hour w-11 -translate-y-1/2 pr-2 text-right text-xs text-muted tabular-nums">{String(h).padStart(2, "0")}:00</span>
              <span className="h-full flex-1 border-t border-line group-hover:bg-soft" />
            </button>
          ))}
          {isToday && nowMin >= from * 60 && nowMin <= to * 60 && (
            <div className="nowline pointer-events-none absolute right-0 left-11 h-0.5 bg-danger" style={{ top: y(nowMin) }}>
              <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-danger" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-y-0 right-1 left-12">
            {blocks.map((b) => {
              const top = y(b.startMin);
              const height = Math.min(y(b.endMin), (to - from) * hourHeight) - top - 2;
              return (
                <div key={b.item.id} className={`ev ${isToday && !b.item.done && nowMin >= b.startMin && nowMin < b.endMin ? "ev-now" : ""} pointer-events-auto absolute flex gap-1.5 overflow-hidden rounded-lg border border-line border-l-4 border-l-accent bg-soft px-1.5 py-0.5 text-[13px] leading-tight`}
                  style={{ top, height, left: `${(b.lane / b.lanes) * 100}%`, width: `calc(${100 / b.lanes}% - 3px)` }}>
                  <Check item={b.item} />
                  <button className="flex min-w-0 flex-1 flex-col text-left" onClick={() => open(b.item)}
                    title={`${b.item.title} ${b.item.start}~${b.item.end ?? ""}`}>
                    <span className={`w-full truncate font-bold ${b.item.done ? "line-through" : ""}`}>{b.item.title}</span>
                    {height >= 36 && <span className="w-full truncate text-xs text-muted">{b.item.start}~{b.item.end}{b.item.place && ` · ${b.item.place}`}</span>}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
