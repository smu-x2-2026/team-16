/**
 * 작은 창의 계산만 모아 둔 파일. 화면(components/mini)과 창(desktop/)은 여기 값을 받아 쓴다.
 * 기준값은 data/mini.json에 있다.
 */
import config from "@/data/mini.json";
import type { MiniPanelLook, MiniPlace, MiniSettings } from "./types";

export const MINI = config;

/**
 * 위젯의 크기. 한 가지뿐이다. 바꾸려면 data/mini.json의 size를 고친다.
 * 자리 계산은 모두 이 크기를 기준으로 한다(왼쪽 위가 0,0).
 */
export const sizeOf = (): Win => ({ width: config.size.width, height: config.size.height });

/**
 * 실제 창의 크기. 위젯 둘레에 여유 공간(margin)을 붙인 것이다.
 * 여유 공간은 투명해서 보이지 않고, 소품이나 캐릭터를 위젯 밖으로 걸쳐 놓을 때 쓴다.
 */
export const canvasOf = () => {
  const margin = config.overhang;
  return { width: config.size.width + margin * 2, height: config.size.height + margin * 2, margin };
};

/** 긴 쪽이 max를 넘지 않게 줄인 크기. 작은 그림은 키우지 않는다. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** 투명한 점이 어느 정도 있으면 "배경 없는 그림"으로 본다. alphas는 점마다의 불투명도(0~255). */
export function looksCutout(alphas: ArrayLike<number>): boolean {
  if (!alphas.length) return false;
  let clear = 0;
  for (let i = 0; i < alphas.length; i++) if (alphas[i] < 128) clear++;
  return clear / alphas.length >= config.cutoutMinClearRatio;
}

export interface Box { left: number; top: number; width: number; height: number }
export interface Win { width: number; height: number }
export interface MiniLayout {
  width: number;
  height: number;
  /** 할 일 판이 놓이는 자리 */
  panel: Box;
  /** 그림이 놓이는 자리 */
  character: Box;
}

/**
 * 아무것도 꾸미지 않았을 때의 자리. 판이 위젯을 채우고, 캐릭터는 위젯 왼쪽 밖에 서서 판에 살짝 걸친다.
 * - photo: 그림이 위젯을 가득 채우고 판은 아래쪽에 둔다(보일 자리는 focusX/Y로 맞춘다).
 * - cutout: data/mini.json의 defaultCharacter 칸 안에 그림 전체가 들어오게 맞추고 바닥에 붙인다.
 * @param ratio 그림의 가로÷세로
 */
export function miniLayout(kind: MiniSettings["kind"], ratio: number): MiniLayout {
  const win = sizeOf();
  // 사진 카드는 사진이 더 보이도록 판을 좁게 시작한다
  if (kind === "photo") return { ...win, panel: panelToBox(config.defaultPanelPhoto, win), character: { left: 0, top: 0, ...win } };
  const panel = panelToBox(config.defaultPanel, win);

  const safe = ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
  const area = panelToBox(config.defaultCharacter, win);
  const width = Math.min(area.width, area.height * safe);
  const height = width / safe;
  return {
    ...win, panel,
    character: roundBox({ left: area.left + (area.width - width) / 2, top: area.top + area.height - height, width, height }),
  };
}

/** 그림 위의 한 점이 "보이는 곳"인지. 투명한 곳이면 클릭을 뒤 창으로 넘긴다. */
export function isSolidAt(alphas: ArrayLike<number>, width: number, height: number, x: number, y: number): boolean {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= width || py >= height) return false;
  return alphas[py * width + px] >= config.solidAlpha;
}

/* ---------- 사용자가 꾸민 자리 ---------- */

type PanelBox = NonNullable<MiniPanelLook["box"]>;
const within = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const roundBox = (b: Box): Box => ({ left: Math.round(b.left), top: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) });

/** 비율로 적힌 그림 자리를 화면 점(px)으로 바꾼다 */
export function toBox(place: Pick<MiniPlace, "x" | "y" | "w">, ratio: number, win: Win): Box {
  const width = place.w * win.width;
  return roundBox({ left: place.x * win.width, top: place.y * win.height, width, height: width / (ratio > 0 ? ratio : 1) });
}
/** 화면 점(px)을 비율로 바꾼다. 끌어서 옮긴 결과를 저장할 때 쓴다. */
export function toPlace(box: Box, win: Win): Pick<MiniPlace, "x" | "y" | "w"> {
  return { x: box.left / win.width, y: box.top / win.height, w: box.width / win.width };
}
/** 기울기를 -180~180도로 맞춘다. 0도와 90도 근처에서는 딱 맞춰 준다(snap이 true일 때). */
export function tidyAngle(deg: number, snap = false): number {
  let a = ((((Number.isFinite(deg) ? deg : 0) + 180) % 360) + 360) % 360 - 180;
  if (snap) {
    const near = Math.round(a / 90) * 90;
    if (Math.abs(a - near) <= 4) a = near === -180 ? 180 : near;
  }
  return Math.round(a);
}
/**
 * 그림이 너무 작아지거나 사라지지 않게 한다.
 * 위젯 밖 여유 공간까지는 나갈 수 있지만, 그림의 가운데는 늘 실제 창 안에 있다.
 */
export function clampPlace<T extends Pick<MiniPlace, "x" | "y" | "w">>(place: T, ratio: number, win: Win): T {
  const safe = ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
  const w = within(place.w, config.picture.minW, config.picture.maxW);
  const h = (w * win.width) / safe / win.height;
  const roomX = config.overhang / win.width;
  const roomY = config.overhang / win.height;
  return { ...place, w, x: within(place.x, -roomX - w / 2, 1 + roomX - w / 2), y: within(place.y, -roomY - h / 2, 1 + roomY - h / 2) };
}
/** 판은 늘 창 안에 다 들어오고, 내용이 보일 만큼은 크다 */
export function clampPanel(box: PanelBox): PanelBox {
  const w = within(box.w, config.panel.minW, 1);
  const h = within(box.h, config.panel.minH, 1);
  return { w, h, x: within(box.x, 0, 1 - w), y: within(box.y, 0, 1 - h) };
}
/**
 * 판을 창 가장자리 가까이 끌면 가장자리에 딱 붙인다. 조금 모자라서 틈으로 배경이 보이는 일을 막는다.
 * @param box 화면 점(px)으로 된 판의 자리
 */
export function snapPanel(box: Box, win: Win, near = config.panel.snapPx): Box {
  let { left, top, width, height } = box;
  if (Math.abs(left) <= near) { width += left; left = 0; }
  if (Math.abs(top) <= near) { height += top; top = 0; }
  if (Math.abs(win.width - (left + width)) <= near) width = win.width - left;
  if (Math.abs(win.height - (top + height)) <= near) height = win.height - top;
  return { left, top, width, height };
}
export const panelToBox = (box: PanelBox, win: Win): Box =>
  roundBox({ left: box.x * win.width, top: box.y * win.height, width: box.w * win.width, height: box.h * win.height });
export const panelFromBox = (box: Box, win: Win): PanelBox =>
  ({ x: box.left / win.width, y: box.top / win.height, w: box.width / win.width, h: box.height / win.height });

/** 그림 하나를 그릴 때 필요한 것 */
export interface Turn { rot: number; flip: boolean }
export interface MiniScene extends MiniLayout {
  /** 캐릭터 그림의 기울기와 뒤집기, 판 앞에 놓을지 */
  characterTurn: Turn & { front: boolean };
  /** 뒤에 있는 것부터 순서대로 */
  stickers: ({ id: string; front: boolean; image: string; box: Box } & Turn)[];
}

/**
 * 작은 창에 놓일 모든 것의 자리. 사용자가 옮긴 것이 있으면 그 자리를, 없으면 miniLayout의 기본 자리를 쓴다.
 * 자리는 위젯의 왼쪽 위를 0,0으로 한 화면 점(px)이다. 위젯 밖에 걸친 것은 음수이거나 위젯 크기보다 크다.
 * @param main 지금 보여 줄 그림의 정보. 그림이 없으면 hasImage가 false(이때 캐릭터는 화면에 그리지 않는다)
 */
export function miniScene(mini: MiniSettings, main: { hasImage: boolean; kind: MiniSettings["kind"]; ratio: number }): MiniScene {
  const auto = miniLayout(main.kind, main.ratio);
  const win = { width: auto.width, height: auto.height };
  // 배경 없는 그림은 옮길 수 있다. 사진 카드만 위젯을 가득 채운 채로 둔다.
  const movable = main.kind === "cutout";
  const place = movable ? mini.place : null;
  return {
    ...auto,
    character: place ? toBox(clampPlace(place, main.ratio, win), main.ratio, win) : auto.character,
    characterTurn: { rot: place?.rot ?? 0, flip: place?.flip ?? false, front: movable && mini.front },
    panel: mini.panel.box ? panelToBox(clampPanel(mini.panel.box), win) : auto.panel,
    stickers: mini.stickers.map((s) => ({
      id: s.id, front: s.front, image: s.image, rot: s.rot, flip: s.flip,
      box: toBox(clampPlace(s, s.ratio, win), s.ratio, win),
    })),
  };
}

/** 기울이고 뒤집은 그림을 그릴 때 쓰는 CSS transform. 아무것도 안 했으면 undefined */
export function turnStyle(t: Turn): string | undefined {
  if (!t.rot && !t.flip) return undefined;
  return `rotate(${t.rot}deg)${t.flip ? " scaleX(-1)" : ""}`;
}
/**
 * 화면의 한 점을, 기울이고 뒤집기 전의 그림 위 자리로 되돌린다. 그림의 투명한 곳인지 알아볼 때 쓴다.
 * @param center 그림 가운데의 화면 자리(기울여도 가운데는 그대로다)
 */
export function untwist(point: { x: number; y: number }, center: { x: number; y: number }, size: { width: number; height: number }, t: Turn) {
  const rad = (-t.rot * Math.PI) / 180;
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const x = dx * Math.cos(rad) - dy * Math.sin(rad);
  const y = dx * Math.sin(rad) + dy * Math.cos(rad);
  return { x: (t.flip ? -x : x) + size.width / 2, y: y + size.height / 2 };
}

/* ---------- 말풍선 ---------- */

export type Side = "left" | "right" | "top" | "bottom";
export interface Tail { side: Side; /** 그 변의 시작(왼쪽이나 위)에서 꼬리 가운데까지의 거리(px) */ at: number }

/** 말풍선 꼬리를 어느 쪽에 달지 정한다. 캐릭터의 가운데를 향한다. 캐릭터가 판 안에 있으면 왼쪽에 단다. */
export function bubbleTail(panel: Box, character: Box, radius: number): Tail {
  const cx = character.left + character.width / 2;
  const cy = character.top + character.height / 2;
  const out = {
    left: panel.left - cx, right: cx - (panel.left + panel.width),
    top: panel.top - cy, bottom: cy - (panel.top + panel.height),
  };
  const side = (Object.keys(out) as Side[]).reduce((a, b) => (out[b] > out[a] ? b : a), "left" as Side);
  const length = side === "left" || side === "right" ? panel.height : panel.width;
  const target = side === "left" || side === "right" ? cy - panel.top : cx - panel.left;
  const margin = Math.min(length / 2, radius + config.bubbleTail);
  return { side: out[side] > 0 ? side : "left", at: within(out[side] > 0 ? target : length / 2, margin, length - margin) };
}

/**
 * 꼬리가 달린 둥근 네모를 한 줄로 그리는 SVG 길. 판과 꼬리를 한 덩어리로 그려야 비치는 판에서 이음매가 보이지 않는다.
 * @param inset 테두리 굵기의 절반. 테두리가 잘리지 않게 그만큼 안쪽에 그린다.
 */
export function bubblePath(width: number, height: number, radius: number, tail: Tail, inset = 0): string {
  const x0 = inset, y0 = inset, x1 = width - inset, y1 = height - inset;
  const r = Math.max(0, Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2));
  const t = config.bubbleTail;
  const half = t * 0.6;
  const n = (v: number) => Math.round(v * 10) / 10;
  const on = (side: Side) => tail.side === side;
  const p: string[] = [`M${n(x0 + r)} ${n(y0)}`];
  if (on("top")) p.push(`L${n(tail.at - half)} ${n(y0)}`, `L${n(tail.at)} ${n(y0 - t)}`, `L${n(tail.at + half)} ${n(y0)}`);
  p.push(`L${n(x1 - r)} ${n(y0)}`, `A${n(r)} ${n(r)} 0 0 1 ${n(x1)} ${n(y0 + r)}`);
  if (on("right")) p.push(`L${n(x1)} ${n(tail.at - half)}`, `L${n(x1 + t)} ${n(tail.at)}`, `L${n(x1)} ${n(tail.at + half)}`);
  p.push(`L${n(x1)} ${n(y1 - r)}`, `A${n(r)} ${n(r)} 0 0 1 ${n(x1 - r)} ${n(y1)}`);
  if (on("bottom")) p.push(`L${n(tail.at + half)} ${n(y1)}`, `L${n(tail.at)} ${n(y1 + t)}`, `L${n(tail.at - half)} ${n(y1)}`);
  p.push(`L${n(x0 + r)} ${n(y1)}`, `A${n(r)} ${n(r)} 0 0 1 ${n(x0)} ${n(y1 - r)}`);
  if (on("left")) p.push(`L${n(x0)} ${n(tail.at + half)}`, `L${n(x0 - t)} ${n(tail.at)}`, `L${n(x0)} ${n(tail.at - half)}`);
  p.push(`L${n(x0)} ${n(y0 + r)}`, `A${n(r)} ${n(r)} 0 0 1 ${n(x0 + r)} ${n(y0)}`, "Z");
  return p.join(" ");
}
