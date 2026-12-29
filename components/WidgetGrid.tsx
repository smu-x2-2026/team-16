"use client";
import { useRef, useState } from "react";
import { GRID, moveTo, nudge, resizeTo, tidy, WIDGETS, type Direction } from "@/lib/layout";
import { update } from "@/lib/store";
import type { AppData, BigCardLook, LayoutItem, WidgetId } from "@/lib/types";
import Card from "./big/Card";
import Icon from "./Icon";
import WidgetBody from "./WidgetBody";

const ARROWS: Record<string, Direction> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
const same = (a: LayoutItem[], b: LayoutItem[]) => JSON.stringify(a) === JSON.stringify(b);

/** show: 여기에 놓을 칸. 숨긴 칸, 옆줄에 둔 칸, 단추로 여는 도구는 빠져서 온다. */
export default function WidgetGrid({ data, date, editing, wide, show, look }: {
  data: AppData; date: string; editing: boolean; wide: boolean; show: WidgetId[]; look: BigCardLook;
}) {
  const away = (i: LayoutItem) => !show.includes(i.id);
  const layout = tidy(data.settings.layout.filter((i) => !away(i)));
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<WidgetId | null>(null);
  const [say, setSay] = useState("");

  const commit = (next: LayoutItem[], id?: WidgetId) => {
    if (same(next, layout)) { if (id) setSay(`${WIDGETS[id].name} 칸은 그쪽으로 더 갈 수 없어요`); return; }
    update((d) => ({ ...d, settings: { ...d.settings, layout: [...next, ...d.settings.layout.filter(away)] } }));
    const me = next.find((i) => i.id === id);
    if (me) setSay(`${WIDGETS[me.id].name}: 왼쪽에서 ${me.x + 1}번째, 위에서 ${me.y + 1}번째, 너비 ${me.w}, 높이 ${me.h}`);
  };

  const drag = (e: React.PointerEvent<HTMLButtonElement>, item: LayoutItem, kind: "move" | "size") => {
    if (e.button !== 0 || !box.current) return;
    const start = layout;
    const el = e.currentTarget;
    const { clientX, clientY, pointerId } = e;
    const scrollY = window.scrollY;
    // 화면 크기 배율(꾸미기의 크기)을 바꿨어도 맞도록, 화면에 실제로 그려진 크기로 한 칸의 너비와 높이를 잰다
    const drawn = box.current.getBoundingClientRect().width;
    const zoom = drawn / (box.current.offsetWidth || drawn) || 1;
    const colW = (drawn + GRID.gap * zoom) / GRID.cols;
    const rowH = (GRID.rowHeight + GRID.gap) * zoom;
    el.setPointerCapture(pointerId);
    setActive(item.id);
    const onMove = (ev: PointerEvent) => {
      const dx = Math.round((ev.clientX - clientX) / colW);
      const dy = Math.round((ev.clientY - clientY + window.scrollY - scrollY) / rowH);
      const next = kind === "move"
        ? moveTo(start, item.id, item.x + dx, item.y + dy)
        : resizeTo(start, item.id, item.w + dx, item.h + dy);
      update((d) => same(d.settings.layout.filter((i) => !away(i)), next) ? d
        : { ...d, settings: { ...d.settings, layout: [...next, ...d.settings.layout.filter(away)] } });
    };
    const stop = () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", stop);
      el.removeEventListener("pointercancel", stop);
      setActive(null);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
  };

  const onKey = (e: React.KeyboardEvent, item: LayoutItem, kind: "move" | "size") => {
    const dir = ARROWS[e.key];
    if (!dir) return;
    e.preventDefault();
    if (kind === "move") return commit(nudge(layout, item.id, dir), item.id);
    const dw = dir === "left" ? -1 : dir === "right" ? 1 : 0;
    const dh = dir === "up" ? -1 : dir === "down" ? 1 : 0;
    commit(resizeTo(layout, item.id, item.w + dw, item.h + dh), item.id);
  };

  // 화면 순서와 키보드 순서가 같도록 위→아래, 왼쪽→오른쪽 순서로 놓는다.
  // 옮기는 중에는 순서를 그대로 두어야 누르고 있는 단추가 끊기지 않는다.
  const [order, setOrder] = useState<WidgetId[]>([]);
  const reading = [...layout].sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.id);
  if (!editing && order.join() !== reading.join()) setOrder(reading);
  const ids = [...order.filter((id) => reading.includes(id)), ...reading.filter((id) => !order.includes(id))];

  if (!layout.length) return <p className="empty">보이는 칸이 없어요. ‘꾸미기’에서 켜 주세요.</p>;

  return (
    <>
      <div ref={box} className="grid" style={{
        gap: GRID.gap,
        gridTemplateColumns: `repeat(${wide ? GRID.cols : 2}, minmax(0, 1fr))`,
        gridAutoRows: wide ? GRID.rowHeight : undefined,
      }}>
        {ids.map((id) => {
          const item = layout.find((i) => i.id === id)!;
          const name = WIDGETS[id].name;
          return (
            <Card key={id} spot={id} look={look} label={name} editing={editing} tail={wide && item.x === 0 ? "left" : "top"}
              className={active === id ? "z-20" : ""}
              style={wide
                ? { gridColumn: `${item.x + 1} / span ${item.w}`, gridRow: `${item.y + 1} / span ${item.h}` }
                : { height: 480 }}>
              <div className="flex h-full min-h-0 flex-col p-3 pt-2">
              <div className="flex min-h-8 shrink-0 items-center gap-1.5 pb-1">
                <span className="text-accent-ink"><Icon name={id} size={16} /></span>
                <h2 className="mr-auto text-[15px] font-bold">{name}</h2>
                {editing && (
                  <button className="btn touch-none cursor-grab active:cursor-grabbing" aria-label={`${name} 칸 옮기기. 화살표 키로도 옮겨요`}
                    onPointerDown={(e) => drag(e, item, "move")} onKeyDown={(e) => onKey(e, item, "move")}><Icon name="move" size={15} />옮기기</button>
                )}
              </div>
              <div className={`min-h-0 flex-1 ${editing ? "opacity-50 select-none" : ""}`} inert={editing}>
                <WidgetBody id={id} data={data} date={date} />
              </div>
              {editing && (
                <button className="btn btn-main absolute right-1.5 bottom-1.5 touch-none cursor-nwse-resize" aria-label={`${name} 칸 크기 바꾸기. 화살표 키로도 바꿔요`}
                  onPointerDown={(e) => drag(e, item, "size")} onKeyDown={(e) => onKey(e, item, "size")}><Icon name="resize" size={15} />크기</button>
              )}
              </div>
            </Card>
          );
        })}
      </div>
      <p className="sr-only" role="status">{say}</p>
    </>
  );
}
