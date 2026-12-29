"use client";
import { useState } from "react";
import { BIG, sideIds } from "@/lib/big";
import { diffDays, formatDate, formatDday, goalText, isTime, toKey } from "@/lib/date";
import { WIDGETS } from "@/lib/layout";
import { todosOn } from "@/lib/planner";
import { update } from "@/lib/store";
import type { AppData, BigCardLook, WidgetId } from "@/lib/types";
import CalcWidget from "../CalcWidget";
import CalendarWidget from "../CalendarWidget";
import DdayWidget from "../DdayWidget";
import Icon from "../Icon";
import Sticker from "../Sticker";
import Card from "./Card";
import Popup from "./Popup";

/** 옆줄에서는 가까운 날 몇 개만 보여 준다. 넣고 지우는 일은 "관리"를 눌러 연다. */
function DdayShort({ data, today }: { data: AppData; today: string }) {
  const list = data.ddays.map((d) => ({ ...d, diff: diffDays(today, d.date) })).filter((d) => d.diff >= 0)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.diff - b.diff).slice(0, 3);
  if (!list.length) return <p className="text-[13px] leading-relaxed text-muted">기다리는 날이나 마감일을 ‘관리’에서 넣어 보세요.</p>;
  return (
    <ul className="flex flex-col gap-1.5">
      {list.map((d) => (
        <li key={d.id} className="flex items-center gap-2">
          <b className="w-12 shrink-0 text-[15px] text-accent-ink tabular-nums">{formatDday(d.diff)}</b>
          <span className="min-w-0 flex-1 truncate text-[13px] leading-tight">{d.title}<small className="block truncate text-xs text-muted">{formatDate(d.date)}</small></span>
        </li>
      ))}
    </ul>
  );
}

interface Props {
  data: AppData; date: string; now: Date; look: BigCardLook;
  /** 작은 창 단추. 쓸 수 없는 곳(브라우저의 좁은 창 등)에서는 null */
  onMini: (() => void) | null; miniBusy: boolean;
  customizing: boolean; onCustomize: () => void; onSave: () => void;
}

/**
 * 큰 화면의 왼쪽 옆줄: 캐릭터와 말풍선, 오늘 목표, 한눈에 볼 칸(달력, D-day), 단추 모음.
 * 어떤 칸을 어떤 순서로 둘지는 설정의 big.side를 따른다.
 */
export default function Side({ data, date, now, look, onMini, miniBusy, customizing, onCustomize, onSave }: Props) {
  const { settings } = data;
  const [tool, setTool] = useState<"calc" | "dday" | null>(null);
  const today = toKey(now);
  const set = (patch: Partial<AppData["settings"]>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const box = "well flex flex-col gap-1.5 rounded-2xl border border-line p-2.5";
  // "기본"이 아닌 분위기에서는 캐릭터 둘레에 오늘 한 만큼 차오르는 계기판을 두른다
  const todos = todosOn(data, date);
  const done = todos.filter((t) => t.done).length;
  const dial = settings.skin !== "flat" && settings.skin !== "note";
  // 기본 캐릭터(둘레가 투명한 그림)는 크게 키워 테 밖으로 살짝 나오게 하고, 사용자가 넣은 그림은 테 안에 둔다
  const inner = !dial ? BIG.character.size : settings.sticker ? BIG.character.size - 40 : BIG.character.inDial;
  const title = (id: WidgetId) => <h2 className="flex items-center gap-1.5 text-[13px] font-bold"><span className="text-accent-ink"><Icon name={id} size={15} /></span>{WIDGETS[id].name}</h2>;

  return (
    <Card spot="side" look={look} label="한눈에 보기" className="sticky top-4 z-[4] shrink-0 self-start" style={{ width: BIG.side.width }}>
      {/* 창이 낮으면 위쪽만 스크롤되고, 단추는 늘 아래에 보인다 */}
      <div className="flex max-h-[calc(100dvh/var(--zoom,1)-32px)] flex-col">
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3.5 pb-3">
        <div className="flex flex-col items-center">
          {dial ? (
            <>
              <div className="dial" role="img" aria-label={`할 일 ${todos.length}개 중 ${done}개 완료`}
                style={{ width: BIG.character.size + 16, height: BIG.character.size + 16, "--p": todos.length ? Math.round((done / todos.length) * 100) : 0 } as React.CSSProperties}>
                <Sticker src={settings.sticker} skin={settings.skin} className="relative z-[1] shrink-0" style={{ width: inner, height: inner }} />
              </div>
              <p className="mt-2 text-[13px] text-muted">{date === today ? "오늘" : "이날"} 한 일 <b className="text-lg text-ink tabular-nums">{done}</b> / {todos.length}</p>
            </>
          ) : <Sticker src={settings.sticker} skin={settings.skin} className="shrink-0" style={{ width: BIG.character.size, height: BIG.character.size }} />}
          <div className="say relative mt-2 w-full rounded-2xl bg-soft px-3 py-2 before:absolute before:-top-1.5 before:left-1/2 before:size-3 before:-translate-x-1/2 before:rotate-45 before:bg-soft">
            <textarea aria-label="오늘의 다짐" placeholder="오늘의 다짐을 적어 보세요" maxLength={80} rows={1} value={settings.motto}
              onChange={(e) => set({ motto: e.target.value.replace(/\n/g, " ") })}
              className="relative block w-full resize-none bg-transparent text-center text-sm leading-snug [field-sizing:content]" />
          </div>
        </div>

        <div className={box}>
          <h2 className="text-[13px] font-bold">오늘 목표</h2>
          <input type="time" aria-label="목표 시각" value={settings.goalTime} className="-ml-1 w-fit rounded-md bg-transparent px-1 text-xl font-extrabold hover:bg-soft"
            onChange={(e) => { const v = e.target.value; if (isTime(v)) set({ goalTime: v }); }} />
          <p className="remain text-[13px] text-accent-ink">{goalText(settings.goalTime, now.getHours() * 60 + now.getMinutes())}</p>
        </div>

        {sideIds(settings).map((id) => id === "calendar" ? (
          <div key={id} className={box}>{title(id)}<div className="h-[232px]"><CalendarWidget data={data} date={date} compact /></div></div>
        ) : id === "dday" ? (
          <div key={id} className={box}>
            <div className="flex items-center">{title(id)}
              <button className={`btn ml-auto min-h-7! ${tool === "dday" ? "btn-on" : ""}`} aria-expanded={tool === "dday"} onClick={() => setTool(tool === "dday" ? null : "dday")}>관리</button>
            </div>
            <DdayShort data={data} today={today} />
          </div>
        ) : null)}

      </div>
        <div className="mx-3.5 flex shrink-0 flex-wrap gap-1.5 border-t-2 border-line pt-2.5 pb-3.5">
          {onMini && <button className="btn" onClick={onMini} disabled={miniBusy}><Icon name="window" size={16} />작은 창</button>}
          <button className={`btn ${customizing ? "btn-on" : ""}`} aria-expanded={customizing} onClick={onCustomize}><Icon name="brush" size={16} />꾸미기</button>
          <button className={`btn ${tool === "calc" ? "btn-on" : ""}`} aria-expanded={tool === "calc"} onClick={() => setTool(tool === "calc" ? null : "calc")}><Icon name="calc" size={16} />계산기</button>
          <button className="btn" onClick={onSave}><Icon name="save" size={16} />저장</button>
        </div>
      </div>
      {tool === "calc" && <Popup title="계산기" onClose={() => setTool(null)} className="w-[264px]"><div className="h-[300px]"><CalcWidget /></div></Popup>}
      {tool === "dday" && <Popup title="D-day 관리" onClose={() => setTool(null)} className="w-[360px]"><div className="h-[340px]"><DdayWidget data={data} /></div></Popup>}
    </Card>
  );
}
