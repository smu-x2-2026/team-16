/** 큰 화면 꾸미기의 계산. 화면을 그리는 코드는 components/big에 있다. */
import config from "@/data/big.json";
import { toMinutes } from "./date";
import { todosOn } from "./planner";
import type { AppData, BigBackground, BigCardLook, BigSticker, CardShape, CardSpot, CardStyle, Settings, WidgetId } from "./types";

export const BIG = config;
export const SIDE_ALLOWED = config.side.allowed as WidgetId[];
export const POPUP_IDS = config.popup as WidgetId[];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 가운데 칸 묶음에 놓이는 칸인지. 옆줄에 둔 칸과 단추로 여는 도구(계산기)는 빠진다. */
export const inGrid = (s: Pick<Settings, "hidden" | "big">, id: WidgetId) =>
  !s.hidden.includes(id) && !s.big.side.includes(id) && !POPUP_IDS.includes(id);

/** 옆줄에 보이는 칸(순서대로) */
export const sideIds = (s: Pick<Settings, "hidden" | "big">) => s.big.side.filter((id) => !s.hidden.includes(id));

/** 옆줄 순서에서 한 칸 위(-1)나 아래(1)로 옮긴다 */
export function shiftSide(side: WidgetId[], id: WidgetId, step: -1 | 1): WidgetId[] {
  const at = side.indexOf(id);
  const to = at + step;
  if (at < 0 || to < 0 || to >= side.length) return side;
  const next = [...side];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}

/**
 * 그 칸의 모양(모양, 모서리, 테두리, 비침). 칸마다 따로 고른 것이 먼저고, 고르지 않은 것은 기본 모양을 따른다.
 * 옆줄은 말풍선이 될 수 없다(꼬리가 가리킬 캐릭터가 그 안에 있다).
 */
export function styleOf(card: BigCardLook, spot: CardSpot): CardStyle {
  const own = card.each[spot] ?? {};
  const shape = own.shape ?? card.shape;
  return {
    shape: spot === "side" && shape === "bubble" ? "card" : shape,
    radius: own.radius ?? card.radius,
    border: own.border ?? card.border,
    glass: own.glass ?? card.glass,
  };
}
export const shapeOf = (card: BigCardLook, spot: CardSpot): CardShape => styleOf(card, spot).shape;

/**
 * 칸 모양을 바꾼다. spot이 "all"이면 모든 칸의 기본 모양을 바꾸고, 그 항목을 따로 골라 둔 칸도 함께 맞춘다.
 * 칸 하나를 고르면 그 칸에만 적어 둔다.
 */
export function restyle(card: BigCardLook, spot: CardSpot | "all", patch: Partial<CardStyle>): BigCardLook {
  if (spot !== "all") return { ...card, each: { ...card.each, [spot]: { ...card.each[spot], ...patch } } };
  const each: BigCardLook["each"] = {};
  for (const [key, own] of Object.entries(card.each) as [CardSpot, Partial<CardStyle>][]) {
    const rest = { ...own };
    for (const k of Object.keys(patch) as (keyof CardStyle)[]) delete rest[k];
    if (Object.keys(rest).length) each[key] = rest;
  }
  return { ...card, ...patch, each };
}

/** 칸 하나에 따로 골라 둔 것을 지워서 모든 칸과 같게 한다 */
export function unstyle(card: BigCardLook, spot: CardSpot): BigCardLook {
  const each = { ...card.each };
  delete each[spot];
  return { ...card, each };
}

/** 소품이 화면 밖으로 사라지지 않게 자리와 크기를 가다듬는다 */
export function clampSticker<T extends Pick<BigSticker, "x" | "y" | "w" | "anchor">>(s: T): T {
  const reach = s.anchor === "page" ? 0 : config.sticker.reach;
  return {
    ...s,
    x: clamp(s.x, -reach, 1 + reach),
    y: clamp(s.y, -reach, 1 + reach),
    w: Math.round(clamp(s.w, config.sticker.minW, config.sticker.maxW)),
  };
}

const tint = (percent: number) => `color-mix(in srgb, var(--line) ${percent}%, transparent)`;
const glow = (percent: number) => `color-mix(in srgb, var(--accent) ${percent}%, transparent)`;
const PATTERNS: Record<string, string> = {
  dots: `radial-gradient(${tint(90)} 2px, transparent 2.5px) 0 0 / 28px 28px`,
  grid: `linear-gradient(${tint(70)} 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, ${tint(70)} 1px, transparent 1px) 0 0 / 28px 28px`,
  stripes: `repeating-linear-gradient(135deg, transparent 0 14px, ${tint(38)} 14px 28px)`,
  checks: `conic-gradient(${tint(34)} 25%, transparent 0 50%, ${tint(34)} 0 75%, transparent 0) 0 0 / 44px 44px`,
  // 포인트 색이 배경에 은은하게 번진 빛
  leaf: `radial-gradient(55% 60% at 12% 18%, ${glow(42)} 0, transparent 62%) fixed, radial-gradient(45% 55% at 88% 12%, ${glow(22)} 0, transparent 60%) fixed, radial-gradient(60% 60% at 72% 100%, ${glow(48)} 0, transparent 62%) fixed`,
  // 별이 뜬 밤하늘에 옅은 모눈. 예전 "관제실" 분위기의 배경이었다.
  space: [[12, 22, 8], [72, 12, 6], [88, 64, 7], [38, 84, 5], [55, 40, 4], [26, 58, 5], [94, 30, 4]]
    .map(([x, y, a]) => `radial-gradient(1.5px 1.5px at ${x}% ${y}%, #fff${a}, transparent) fixed`).join(", ")
    + `, linear-gradient(${glow(6)} 1px, transparent 1px) 0 0 / 32px 32px, linear-gradient(90deg, ${glow(6)} 1px, transparent 1px) 0 0 / 32px 32px`
    + `, radial-gradient(50% 50% at 70% 0%, color-mix(in srgb, var(--accent) 16%, transparent) 0, transparent 70%) fixed, radial-gradient(45% 50% at 0% 100%, ${glow(14)} 0, transparent 70%) fixed`,
  // 눈 내리는 밤의 유리 나무 숲. 직접 그린 그림(public/backgrounds)이고 "유리나무" 분위기의 기본 배경이다.
  tree: `url("/backgrounds/glass-tree.webp") center / cover fixed`,
  // 성운과 행성이 있는 우주 그림(사용자가 Gemini로 만든 그림을 가로 화면에 맞게 자른 것). "우주" 분위기의 기본 배경이다.
  cosmos: `url("/backgrounds/deep-space.webp") center / cover fixed`,
  // 결이 보이는 종이. "공책" 분위기의 배경이다.
  paper: `url("/backgrounds/paper-fiber.svg"), url("/backgrounds/paper-grain.svg")`,
  lamp: `radial-gradient(50% 45% at 62% 0%, ${glow(30)} 0, transparent 70%) fixed, radial-gradient(40% 40% at 0% 100%, ${glow(18)} 0, transparent 70%) fixed`,
};

/** 배경을 그리는 CSS. 색은 테마의 배경색(--bg)을 따른다. */
export function backgroundCss(bg: BigBackground): string {
  if (bg.kind === "pattern") return `${PATTERNS[bg.pattern] ?? PATTERNS.dots}, var(--bg)`;
  if (bg.kind === "image" && bg.image) {
    const veil = `color-mix(in srgb, var(--bg) ${Math.round(clamp(bg.veil, 0, config.background.veilMax) * 100)}%, transparent)`;
    return `linear-gradient(${veil}, ${veil}), url("${bg.image}") center / cover fixed, var(--bg)`;
  }
  return "var(--bg)";
}

/** 날짜 아래에 한 줄로 보여 주는 오늘의 요약 */
export function dayStatus(data: Pick<AppData, "todos" | "rules" | "schedule">, date: string, today: string, nowMin: number): string {
  const todos = todosOn(data, date);
  const parts = [todos.length ? `할 일 ${todos.length}개 중 ${todos.filter((t) => t.done).length}개 완료` : "할 일이 아직 없어요"];
  const timed = data.schedule
    .filter((s) => s.date === date && s.start && !s.done)
    .sort((a, b) => toMinutes(a.start!) - toMinutes(b.start!));
  const next = date === today ? timed.find((s) => toMinutes(s.start!) >= nowMin) : timed[0];
  if (next) parts.push(`${date === today ? "다음 일정" : "첫 일정"} ${next.start} ${next.title}`);
  return parts.join(" · ");
}

/** 그림을 더 넣어도 저장 공간(브라우저마다 보통 5MB)을 넘지 않는지 */
export const hasRoom = (data: AppData, extraChars: number) =>
  JSON.stringify(data).length + extraChars <= config.storageMaxChars;
