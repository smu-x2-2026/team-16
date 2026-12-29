import defaults from "@/data/defaults.json";
import type { LayoutItem, WidgetId } from "./types";

export const GRID = defaults.grid;
export const WIDGETS = defaults.widgets as Record<WidgetId, {
  name: string; x: number; y: number; w: number; h: number; minW: number; minH: number;
}>;
export const WIDGET_IDS = Object.keys(WIDGETS) as WidgetId[];

export function defaultLayout(): LayoutItem[] {
  return WIDGET_IDS.map((id) => {
    const { x, y, w, h } = WIDGETS[id];
    return { id, x, y, w, h };
  });
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const overlapX = (a: LayoutItem, b: LayoutItem) => a.x < b.x + b.w && b.x < a.x + a.w;
export const collides = (a: LayoutItem, b: LayoutItem) =>
  overlapX(a, b) && a.y < b.y + b.h && b.y < a.y + a.h;
const byPlace = (a: LayoutItem, b: LayoutItem) => a.y - b.y || a.x - b.x;

export function fit(item: LayoutItem): LayoutItem {
  const m = WIDGETS[item.id];
  const w = clamp(Math.round(item.w), m.minW, GRID.cols);
  const h = clamp(Math.round(item.h), m.minH, GRID.maxRows);
  return { ...item, w, h, x: clamp(Math.round(item.x), 0, GRID.cols - w), y: Math.max(0, Math.round(item.y)) };
}

/** 순서대로 놓으면서 겹치면 아래로 밀고, 빈 곳이 있으면 위로 당긴다 */
function pack(ordered: LayoutItem[]): LayoutItem[] {
  const placed: LayoutItem[] = [];
  for (const raw of ordered) {
    const item = { ...raw };
    const hit = () => placed.some((p) => collides(p, item));
    while (hit()) item.y += 1;
    while (item.y > 0) {
      item.y -= 1;
      if (hit()) { item.y += 1; break; }
    }
    placed.push(item);
  }
  return placed;
}

export function tidy(items: LayoutItem[]): LayoutItem[] {
  return pack(items.map(fit).sort(byPlace));
}

export function moveTo(items: LayoutItem[], id: WidgetId, x: number, y: number): LayoutItem[] {
  const old = items.find((i) => i.id === id);
  if (!old) return items;
  const me = fit({ ...old, x, y });
  const others = items.filter((i) => i.id !== id).sort(byPlace);
  const down = me.y > old.y;
  // 다른 칸의 가운데를 넘어가면 자리를 바꾼다
  const at = others.findIndex((o) => overlapX(me, o) &&
    (down ? me.y + me.h <= o.y + o.h / 2 : me.y < o.y + o.h / 2));
  const order = at < 0 ? [...others, me] : [...others.slice(0, at), me, ...others.slice(at)];
  return pack(order);
}

export function resizeTo(items: LayoutItem[], id: WidgetId, w: number, h: number): LayoutItem[] {
  const me = items.find((i) => i.id === id);
  if (!me) return items;
  const next = fit({ ...me, w: Math.min(w, GRID.cols - me.x), h });
  const others = items.filter((i) => i.id !== id).sort(byPlace);
  const at = others.findIndex((o) => byPlace(me, o) < 0);
  return pack(at < 0 ? [...others, next] : [...others.slice(0, at), next, ...others.slice(at)]);
}

export type Direction = "left" | "right" | "up" | "down";

/** 키보드 이동: 좌우는 한 칸씩, 위아래는 옆 칸을 건너뛰며 자리를 바꾼다 */
export function nudge(items: LayoutItem[], id: WidgetId, dir: Direction): LayoutItem[] {
  const me = items.find((i) => i.id === id);
  if (!me) return items;
  if (dir === "left") return moveTo(items, id, me.x - 1, me.y);
  if (dir === "right") return moveTo(items, id, me.x + 1, me.y);
  const near = items.filter((o) => o.id !== id && overlapX(me, o));
  if (dir === "up") {
    const above = near.filter((o) => o.y < me.y).sort((a, b) => b.y + b.h - a.y - a.h)[0];
    return above ? moveTo(items, id, me.x, above.y) : items;
  }
  const below = near.filter((o) => o.y > me.y).sort(byPlace)[0];
  return below ? moveTo(items, id, me.x, below.y + below.h) : items;
}

/** 두 칸의 자리를 맞바꾼다. 크기도 자리와 함께 넘겨받되, 칸마다 정해진 가장 작은 크기는 지킨다. */
export function swapSlots(items: LayoutItem[], a: WidgetId, b: WidgetId): LayoutItem[] {
  const A = items.find((i) => i.id === a);
  const B = items.find((i) => i.id === b);
  if (!A || !B || a === b) return items;
  return tidy(items.map((i) => (i.id === a ? { ...B, id: a } : i.id === b ? { ...A, id: b } : i)));
}

/** 읽는 순서(위→아래, 왼쪽→오른쪽) */
export const readingOrder = (items: LayoutItem[]): WidgetId[] => [...items].sort(byPlace).map((i) => i.id);

/** 읽는 순서에서 한 칸 앞(-1)이나 뒤(1)의 칸과 자리를 바꾼다 */
export function shiftOrder(items: LayoutItem[], id: WidgetId, step: -1 | 1): LayoutItem[] {
  const order = readingOrder(items);
  const other = order[order.indexOf(id) + step];
  return order.includes(id) && other ? swapSlots(items, id, other) : items;
}
