/**
 * 저장에 관한 코드는 모두 이 파일에 있다.
 * 브라우저 저장(localStorage), 파일로 내보내기, 파일 불러오기,
 * 예전 설치형 데스크메이트 파일(deskmate-data.json) 바꾸기.
 */
import defaults from "@/data/defaults.json";
import big from "@/data/big.json";
import skins from "@/data/skins.json";
import mini from "@/data/mini.json";
import themes from "@/data/themes.json";
import { isDateKey, isTime, toMinutes, weekday } from "./date";
import { isHex, isReadable } from "./color";
import { defaultLayout, tidy, WIDGET_IDS } from "./layout";
import type { AppData, BigAnchor, BigLook, BigPreset, BigSettings, BigSticker, CardShape, CardSpot, CardStyle, Dday, Skin, FontChoice, LayoutItem, Memo, MiniButton, MiniButtonLook, MiniDesign, MiniPanelLook, MiniPlace, MiniPreset, MiniSettings, MiniSticker, MiniTab, MiniTextLook, RepeatRule, ScheduleItem, Settings, SkinLook, Theme, Todo, WidgetId, PastItem } from "./types";

export const STORAGE_KEY = "deskmate:v1";
const BROKEN_KEY = "deskmate:broken";
export const THEMES: Theme[] = themes;

export const newId = () => crypto.randomUUID();

export const emptyPanelLook = (): MiniPanelLook => ({ shape: "card", box: null, color: null, ...mini.panel.default });
export const emptyFont = (): FontChoice => ({ font: mini.fonts[0].id, custom: null });
export const emptyTextLook = (): MiniTextLook => ({ ...emptyFont(), scale: 1, color: null });
export const emptyButtonLook = (): MiniButtonLook => ({ shape: "soft", color: null, clear: false, icons: "line", hidden: [] });
const ALL_TABS = mini.tabs as MiniTab[];

export function emptyMini(): MiniSettings {
  return {
    image: null, kind: "cutout", focusX: mini.defaultFocus.x, focusY: mini.defaultFocus.y,
    place: null, front: false, stickers: [], panel: emptyPanelLook(),
    text: emptyTextLook(), buttons: emptyButtonLook(), tabs: [...ALL_TABS],
    pinned: true,
  };
}

/** 처음 여는 화면과 "처음 모양으로 되돌리기"의 모양: 장식 없는 기본 분위기, 목록의 첫 색, 처음 칸 모양 */
export function firstLook(): Pick<AppData["settings"], "skin" | "theme" | "big"> {
  return { skin: "flat", theme: THEMES[0], big: emptyBig() };
}

type SkinBase = { id: string; name: string; miniRadius?: number; theme?: Pick<Theme, "accent" | "bg" | "text">; background?: Partial<BigSettings["background"]>; card?: CardStyle; buttons?: BigSettings["buttons"] };
const skinBase = (id: Skin) => (skins.skins as SkinBase[]).find((x) => x.id === id);

/** 그 분위기에서 쓰는 색 */
export function skinTheme(id: Skin): Theme {
  const skin = skinBase(id);
  return skin?.theme ? { id: `skin-${id}`, name: skin.name, ...skin.theme } : THEMES[0];
}

/** 그 분위기의 처음 모습. 아무것도 꾸미지 않은 상태다. side(옆줄에 둔 칸)는 칸 배치라서 지금 것을 그대로 받는다. */
export function freshLook(id: Skin, side?: WidgetId[]): SkinLook {
  const skin = skinBase(id);
  const base = emptyBig();
  return {
    theme: skinTheme(id), font: emptyFont(), sticker: null,
    big: {
      ...base, side: side ?? base.side,
      background: { ...base.background, kind: "color", ...skin?.background },
      card: { ...base.card, ...skin?.card, each: {} },
      buttons: skin?.buttons ?? base.buttons,
    },
    mini: { ...designOf(emptyMini()), panel: { ...emptyPanelLook(), ...(skin?.miniRadius === undefined ? {} : { radius: skin.miniRadius }) } },
    bigPresets: [], miniPresets: [],
  };
}

export function emptyData(): AppData {
  return {
    version: 1, todos: [], rules: [], schedule: [], memos: [], ddays: [], history: [],
    settings: {
      motto: defaults.motto, goalTime: defaults.goalTime, lined: false, sticker: null, font: emptyFont(), mini: emptyMini(), miniPresets: [],
      ...firstLook(), bigPresets: [],
      looks: {}, customThemes: [], layout: defaultLayout(), hidden: [],
    },
  };
}

/* ---------- 모양 검사: 이상한 값은 버리고 쓸 수 있는 것만 남긴다 ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const dates = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(isDateKey))] : []);

function list<T extends { id: string }>(v: unknown, read: (o: Obj) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  return v.filter(isObj).flatMap((o) => {
    const item = read(o);
    if (!item) return [];
    if (!item.id || seen.has(item.id)) item.id = newId();
    seen.add(item.id);
    return [item];
  });
}

const readTodo = (o: Obj): Todo | null =>
  str(o.text).trim() && isDateKey(o.date) ? { id: str(o.id), text: str(o.text), date: o.date, done: o.done === true } : null;

const readRule = (o: Obj): RepeatRule | null =>
  str(o.text).trim() && isDateKey(o.startDate) && (o.repeat === "daily" || o.repeat === "weekly")
    ? {
        id: str(o.id), text: str(o.text), repeat: o.repeat, startDate: o.startDate,
        endDate: isDateKey(o.endDate) ? o.endDate : null, doneDates: dates(o.doneDates), skipDates: dates(o.skipDates),
      }
    : null;

function readSchedule(o: Obj): ScheduleItem | null {
  if (!str(o.title).trim() || !isDateKey(o.date)) return null;
  const start = isTime(o.start) ? o.start : null;
  const end = start && isTime(o.end) && toMinutes(o.end) > toMinutes(start) ? o.end : null;
  return { id: str(o.id), title: str(o.title), date: o.date, start, end, place: str(o.place), done: o.done === true };
}

const readMemo = (o: Obj): Memo | null =>
  typeof o.text === "string"
    ? { id: str(o.id), text: o.text, date: isDateKey(o.date) ? o.date : null, updatedAt: Number(o.updatedAt) || 0 }
    : null;

const readDday = (o: Obj): Dday | null =>
  str(o.title).trim() && isDateKey(o.date) ? { id: str(o.id), title: str(o.title), date: o.date, pinned: o.pinned === true } : null;

function readTheme(o: Obj): Theme | null {
  if (!isHex(o.accent) || !isHex(o.bg) || !isHex(o.text)) return null;
  const t = { id: str(o.id), name: str(o.name, "내 테마"), accent: o.accent, bg: o.bg, text: o.text };
  return isReadable(t) ? t : null;
}

/** 큰 화면 꾸미기의 처음 모양 */
export function emptyBig(): BigSettings {
  return {
    background: { kind: "color", pattern: big.background.patterns[0].id, image: null, veil: big.background.veilDefault },
    card: { ...(big.card.default as CardStyle), each: {} },
    stickers: [], scale: 1, buttons: "soft", side: [...(big.side.default as WidgetId[])],
    glass: { solid: 0, contrast: 0 },
  };
}

const isWidget = (v: unknown): v is WidgetId => WIDGET_IDS.includes(v as WidgetId);

function readLayout(v: unknown): LayoutItem[] {
  const saved = new Map<WidgetId, LayoutItem>();
  if (Array.isArray(v)) {
    for (const o of v.filter(isObj)) {
      if (isWidget(o.id) && [o.x, o.y, o.w, o.h].every((n) => Number.isFinite(n) && Math.abs(n as number) < 1000)) {
        saved.set(o.id, { id: o.id, x: o.x as number, y: o.y as number, w: o.w as number, h: o.h as number });
      }
    }
  }
  return tidy(defaultLayout().map((d) => saved.get(d.id) ?? d));
}

function readSticker(v: unknown): string | null {
  return typeof v === "string" && /^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i.test(v) ? v : null;
}

const percent = (v: unknown, fallback: number) =>
  (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : fallback);

const between = (v: unknown, lo: number, hi: number, fallback: number) =>
  (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback);

function readPlace(v: unknown): MiniPlace | null {
  if (!isObj(v) || [v.x, v.y, v.w].some((n) => typeof n !== "number" || !Number.isFinite(n))) return null;
  return {
    x: between(v.x, -3, 3, 0), y: between(v.y, -3, 3, 0), w: between(v.w, mini.picture.minW, mini.picture.maxW, 0.5),
    rot: between(v.rot, -180, 180, 0), flip: v.flip === true,
  };
}

function readMiniSticker(o: Obj): MiniSticker | null {
  const image = readSticker(o.image);
  const place = readPlace(o);
  if (!image || !place) return null;
  return { ...place, id: str(o.id) || newId(), image, ratio: between(o.ratio, 0.05, 20, 1), front: o.front !== false };
}

function readPanelLook(v: unknown): MiniPanelLook {
  const base = emptyPanelLook();
  if (!isObj(v)) return base;
  const b = v.box;
  const box = isObj(b) && [b.x, b.y, b.w, b.h].every((n) => typeof n === "number" && Number.isFinite(n))
    ? { x: between(b.x, 0, 1, 0), y: between(b.y, 0, 1, 0), w: between(b.w, mini.panel.minW, 1, 1), h: between(b.h, mini.panel.minH, 1, 0.6) }
    : null;
  return {
    shape: v.shape === "bubble" || v.shape === "none" ? v.shape : "card",
    box,
    color: isHex(v.color) ? v.color : null,
    opacity: between(v.opacity, mini.panel.opacityMin, 1, base.opacity),
    rows: between(v.rows, 0, 1, base.rows),
    radius: between(v.radius, 0, mini.panel.radiusMax, base.radius),
    border: v.border !== false,
  };
}

/** 이름표가 이상한 글꼴은 버리고 기본 글꼴로 돌아간다 */
function readFont(v: unknown): FontChoice {
  const base = emptyFont();
  if (!isObj(v)) return base;
  const c = v.custom;
  const custom = isObj(c) && /^[\w-]{1,64}$/.test(str(c.id)) ? { id: str(c.id), name: str(c.name).trim().slice(0, 60) || "내 글꼴" } : null;
  return { font: mini.fonts.some((f) => f.id === v.font) || (v.font === "custom" && custom) ? (v.font as string) : base.font, custom };
}

function readTextLook(v: unknown): MiniTextLook {
  if (!isObj(v)) return emptyTextLook();
  return {
    ...readFont(v),
    scale: between(v.scale, mini.text.scaleMin, mini.text.scaleMax, 1),
    color: isHex(v.color) ? v.color : null,
  };
}

function readButtonLook(v: unknown): MiniButtonLook {
  const base = emptyButtonLook();
  if (!isObj(v)) return base;
  const canHide: MiniButton[] = ["pin", "expand"];
  return {
    shape: v.shape === "circle" || v.shape === "square" ? v.shape : "soft",
    color: isHex(v.color) ? v.color : null,
    clear: v.clear === true,
    icons: v.icons === "emoji" ? "emoji" : "line",
    hidden: Array.isArray(v.hidden) ? canHide.filter((b) => (v.hidden as unknown[]).includes(b)) : [],
  };
}

/** 아는 칸만, 겹치지 않게. 하나도 없으면 전부 보여 준다. */
function readTabs(v: unknown): MiniTab[] {
  const tabs = Array.isArray(v) ? [...new Set(v.filter((t): t is MiniTab => ALL_TABS.includes(t as MiniTab)))] : [];
  return tabs.length ? tabs : [...ALL_TABS];
}

/** 예전 파일에는 mini가 없다. 없거나 이상하면 기본값으로 채운다. */
function readMini(v: unknown): MiniSettings {
  const base = emptyMini();
  if (!isObj(v)) return base;
  return {
    image: readSticker(v.image),
    kind: v.kind === "photo" ? "photo" : "cutout",
    focusX: percent(v.focusX, base.focusX),
    focusY: percent(v.focusY, base.focusY),
    place: readPlace(v.place),
    front: v.front === true,
    stickers: list(v.stickers, readMiniSticker).slice(0, mini.sticker.max),
    panel: readPanelLook(v.panel),
    text: readTextLook(v.text),
    buttons: readButtonLook(v.buttons),
    tabs: readTabs(v.tabs),
    pinned: v.pinned !== false,
  };
}

/** 지금 어디선가 쓰고 있는 글꼴 파일의 id. 여기에 없는 파일만 지워도 된다. */
export function fontsInUse(s: Settings): string[] {
  const kept = Object.values(s.looks);
  const ids = [
    s.font.custom?.id, s.mini.text.custom?.id, ...s.miniPresets.map((p) => p.design.text.custom?.id), ...s.bigPresets.map((p) => p.look.font.custom?.id),
    ...kept.flatMap((k) => [k.font.custom?.id, k.mini.text.custom?.id, ...k.miniPresets.map((p) => p.design.text.custom?.id), ...k.bigPresets.map((p) => p.look.font.custom?.id)]),
  ];
  return ids.filter((id): id is string => !!id);
}

/* ---------- 꾸민 모양을 저장하고 나누기 ---------- */

const DESIGN_MARK = "deskmate-mini-design";

export function designOf(m: MiniSettings): MiniDesign {
  const design: Partial<MiniSettings> = { ...m };
  delete design.pinned;
  return design as MiniDesign;
}
function readDesign(v: unknown): MiniDesign {
  return designOf(readMini(v));
}
function readPreset(o: Obj): MiniPreset | null {
  if (!isObj(o.design)) return null;
  return { id: str(o.id) || newId(), name: str(o.name).trim().slice(0, 30) || "내 모양", design: readDesign(o.design) };
}
/** 친구에게 보낼 파일 내용 */
export const exportDesignText = (design: MiniDesign) =>
  JSON.stringify({ app: DESIGN_MARK, version: 1, design }, null, 2);
/** 받은 모양 파일을 읽는다. 데스크메이트 모양 파일이 아니면 한국어 이유와 함께 실패한다. */
export function parseDesign(text: string): MiniDesign {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("파일을 읽을 수 없어요. 데스크메이트에서 내보낸 모양 파일인지 확인해 주세요."); }
  if (!isObj(raw) || raw.app !== DESIGN_MARK || !isObj(raw.design)) throw new Error("데스크메이트 작은 창 모양 파일이 아니에요.");
  return readDesign(raw.design);
}

/* ---------- 큰 화면 꾸미기 ---------- */

const SHAPES: CardShape[] = ["card", "bubble", "glass"];
const isShape = (v: unknown): v is CardShape => SHAPES.includes(v as CardShape);
const SPOTS: CardSpot[] = [...WIDGET_IDS, "side"];
const isImage = (v: unknown): v is string => typeof v === "string" && /^data:image\/(png|webp|jpeg);base64,[a-z0-9+/=]+$/i.test(v);

function readBigSticker(o: Obj): BigSticker | null {
  if (!isImage(o.image) || [o.x, o.y, o.w].some((n) => typeof n !== "number" || !Number.isFinite(n))) return null;
  const anchor: BigAnchor = SPOTS.includes(o.anchor as CardSpot) ? (o.anchor as CardSpot) : "page";
  const reach = anchor === "page" ? 0 : big.sticker.reach;
  return {
    id: str(o.id) || newId(), image: o.image, ratio: between(o.ratio, 0.05, 20, 1), anchor,
    x: between(o.x, -reach, 1 + reach, 0.5), y: between(o.y, -reach, 1 + reach, 0.5),
    w: between(o.w, big.sticker.minW, big.sticker.maxW, big.sticker.startW),
    rot: between(o.rot, -180, 180, 0), flip: o.flip === true, front: o.front !== false,
  };
}

/** 예전에 따로 있던 분위기가 합쳐진 곳. 밤의 등불(glow)은 유리 숲과 합쳐져 유리나무(glass)가 됐다. */
const MERGED_SKINS: Record<string, Skin> = { glow: "glass" };
/** 저장된 분위기를 읽는다. 합쳐진 분위기는 합쳐진 쪽으로, 모르는 분위기는 기본으로 연다. */
export function readSkin(v: unknown): Skin {
  const id = typeof v === "string" ? MERGED_SKINS[v] ?? v : "";
  return skins.skins.some((x) => x.id === id) ? (id as Skin) : "flat";
}

/**
 * 공책이 잠깐 "flat" 이름표를 쓴 적이 있다(2026-12-29). 그때 공책을 고른 화면과 저장한 모양은
 * 공책의 색 이름표(skin-flat)나 종이 배경으로 알아보고 공책(note)으로 읽는다. 그 밖의 flat은 장식 없는 기본이다.
 */
function wasNotebook(v: Obj): boolean {
  if (v.skin !== "flat") return false;
  const bg = isObj(v.big) && isObj(v.big.background) ? v.big.background : null;
  return (isObj(v.theme) && v.theme.id === "skin-flat") || (bg?.kind === "pattern" && bg.pattern === "paper");
}

/** 유리 조절의 세기(0~1). 켜고 끄기로 저장하던 때의 값(true/false)은 끝까지 올린 것과 내린 것으로 읽는다. */
const readLevel = (v: unknown, fallback: number): number => (v === true ? 1 : typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback);

/** 예전 파일에는 big이 없다. 없거나 이상하면 처음 모양으로 채운다. */
function readBig(v: unknown): BigSettings {
  const base = emptyBig();
  if (!isObj(v)) return base;
  const bg = isObj(v.background) ? v.background : {};
  const image = isImage(bg.image) ? bg.image : null;
  const kind = bg.kind === "pattern" ? "pattern" : bg.kind === "image" && image ? "image" : "color";
  const card = isObj(v.card) ? v.card : {};
  // 칸마다 따로 고른 것. 아는 칸의 아는 항목만 받는다. shapes는 모양만 따로 고를 수 있던 때의 이름이다.
  const each: Partial<Record<CardSpot, Partial<CardStyle>>> = {};
  for (const spot of SPOTS) {
    const o = isObj(card.each) && isObj(card.each[spot]) ? card.each[spot] : {};
    const old = isObj(card.shapes) ? card.shapes[spot] : undefined;
    const own: Partial<CardStyle> = {};
    if (isShape(o.shape)) own.shape = o.shape; else if (isShape(old)) own.shape = old;
    if (typeof o.radius === "number") own.radius = between(o.radius, 0, big.card.radiusMax, base.card.radius);
    if (typeof o.border === "boolean") own.border = o.border;
    if (typeof o.glass === "number") own.glass = between(o.glass, big.card.glassMin, big.card.glassMax, base.card.glass);
    if (Object.keys(own).length) each[spot] = own;
  }
  const allowed = big.side.allowed as WidgetId[];
  return {
    background: {
      kind, image,
      pattern: big.background.patterns.some((p) => p.id === bg.pattern) ? (bg.pattern as string) : base.background.pattern,
      veil: between(bg.veil, 0, big.background.veilMax, base.background.veil),
    },
    card: {
      shape: isShape(card.shape) ? card.shape : base.card.shape, each,
      radius: between(card.radius, 0, big.card.radiusMax, base.card.radius),
      border: card.border !== false,
      glass: between(card.glass, big.card.glassMin, big.card.glassMax, base.card.glass),
    },
    stickers: list(v.stickers, readBigSticker).slice(0, big.sticker.max),
    scale: between(v.scale, big.text.scaleMin, big.text.scaleMax, 1),
    buttons: v.buttons === "round" || v.buttons === "square" ? v.buttons : "soft",
    side: Array.isArray(v.side) ? [...new Set(v.side.filter((id): id is WidgetId => allowed.includes(id as WidgetId)))] : base.side,
    glass: isObj(v.glass) ? { solid: readLevel(v.glass.solid, v.glass.tint === true ? 0.6 : 0), contrast: readLevel(v.glass.contrast, 0) } : base.glass,
  };
}

const LOOK_MARK = "deskmate-big-design";

/** 지금 큰 화면의 꾸민 모양만 떼어 낸다 */
export const lookOf = (s: Settings): BigLook =>
  ({ skin: s.skin, theme: s.theme, font: s.font, sticker: s.sticker, big: s.big, layout: s.layout, hidden: s.hidden });

function readLook(v: unknown): BigLook {
  const s = readSettings(isObj(v) ? { ...v, big: isObj(v.big) ? v.big : {} } : v);
  return lookOf(s);
}
function readBigPreset(o: Obj): BigPreset | null {
  if (!isObj(o.look)) return null;
  return { id: str(o.id) || newId(), name: str(o.name).trim().slice(0, 30) || "내 모양", look: readLook(o.look) };
}
/** 친구에게 보낼 파일 내용 */
export const exportLookText = (look: BigLook) => JSON.stringify({ app: LOOK_MARK, version: 1, look }, null, 2);
/** 받은 모양 파일을 읽는다. 큰 화면 모양 파일이 아니면 한국어 이유와 함께 실패한다. */
export function parseLook(text: string): BigLook {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("파일을 읽을 수 없어요. 데스크메이트에서 내보낸 모양 파일인지 확인해 주세요."); }
  if (!isObj(raw) || raw.app !== LOOK_MARK || !isObj(raw.look)) throw new Error("데스크메이트 큰 화면 모양 파일이 아니에요.");
  return readLook(raw.look);
}

/** 다른 분위기들이 간직한 꾸밈을 읽는다. 지금 분위기(now)의 것은 설정 바로 아래에 있으므로 여기서는 버린다. */
function readLooks(v: unknown, now: Skin, side: WidgetId[]): Settings["looks"] {
  const looks: Settings["looks"] = {};
  if (!isObj(v)) return looks;
  for (const { id } of skins.skins as { id: Skin }[]) {
    const o = v[id];
    if (id === now || !isObj(o)) continue;
    looks[id] = {
      theme: (isObj(o.theme) && readTheme(o.theme)) || skinTheme(id),
      font: readFont(o.font), sticker: readSticker(o.sticker),
      big: { ...readBig(o.big), side },
      mini: designOf(readMini(o.mini)),
      bigPresets: list(o.bigPresets, readBigPreset).filter((p) => p.look.skin === id).slice(0, big.presets.max),
      miniPresets: list(o.miniPresets, readPreset).slice(0, mini.presets.max),
    };
  }
  return looks;
}

function readSettings(v: unknown): Settings {
  const base = emptyData().settings;
  if (!isObj(v)) return base;
  const skin: Skin = wasNotebook(v) ? "note" : readSkin(v.skin);
  const bigNow = readBig(v.big);
  const looks = readLooks(v.looks, skin, bigNow.side);
  // 분위기마다 내 모양을 따로 두기 전에 저장한 모양은 한 목록에 섞여 있다. 다른 분위기의 모양은 그 분위기의 목록으로 옮긴다.
  const presets = list(v.bigPresets, readBigPreset);
  for (const p of presets) {
    if (p.look.skin === skin) continue;
    const home = (looks[p.look.skin] ??= freshLook(p.look.skin, bigNow.side));
    if (home.bigPresets.length < big.presets.max && !home.bigPresets.some((x: BigPreset) => x.id === p.id)) home.bigPresets.push(p);
  }
  return {
    motto: str(v.motto, base.motto),
    goalTime: isTime(v.goalTime) ? v.goalTime : base.goalTime,
    lined: v.lined === true,
    sticker: readSticker(v.sticker),
    font: readFont(v.font),
    // 분위기마다 작은 창 꾸미기를 따로 두기 전에는 우주에서 판 모서리를 늘 각지게 그렸다. 그때 저장한 화면은 그 모습 그대로 연다.
    mini: ((m) => (!isObj(v.looks) && m.panel.radius === mini.panel.default.radius ? { ...m, panel: { ...m.panel, radius: freshLook(skin).mini.panel.radius } } : m))(readMini(v.mini)),
    miniPresets: list(v.miniPresets, readPreset).slice(0, mini.presets.max),
    big: bigNow,
    bigPresets: presets.filter((p) => p.look.skin === skin).slice(0, big.presets.max),
    skin,
    theme: (isObj(v.theme) && readTheme(v.theme)) || base.theme,
    looks,
    customThemes: list(v.customThemes, readTheme),
    // big이 없으면 구조를 바꾸기 전에 저장한 것이다. 그때의 칸 배치는 새 구조에 맞지 않아 새 기본 배치로 바꾼다.
    layout: isObj(v.big) ? readLayout(v.layout) : defaultLayout(),
    hidden: Array.isArray(v.hidden) ? [...new Set(v.hidden.filter(isWidget))] : [],
  };
}

const KINDS = ["todo", "schedule", "memo", "dday"] as const;
function readPast(o: Obj): PastItem | null {
  const kind = KINDS.find((k) => k === o.kind);
  const text = str(o.text);
  if (!kind || !text.trim()) return null;
  return { id: str(o.id) || newId(), kind, text, date: isDateKey(o.date) ? o.date : null, done: o.done === true, at: typeof o.at === "number" && Number.isFinite(o.at) ? o.at : 0 };
}

function readData(o: Obj): AppData {
  return {
    version: 1,
    todos: list(o.todos, readTodo), rules: list(o.rules, readRule), schedule: list(o.schedule, readSchedule),
    memos: list(o.memos, readMemo), ddays: list(o.ddays, readDday), history: list(o.history, readPast).slice(0, defaults.history.max), settings: readSettings(o.settings),
  };
}

/* ---------- 예전 설치형 프로그램의 deskmate-data.json ---------- */

function readLegacy(o: Obj): AppData {
  const data = emptyData();
  const rules = new Map<string, RepeatRule>();
  if (Array.isArray(o.repeatRules)) {
    for (const r of o.repeatRules.filter(isObj)) {
      if (!isDateKey(r.createdDate)) continue;
      const rule = readRule({ ...r, startDate: r.createdDate });
      if (rule) rules.set(rule.id, rule);
    }
  }
  if (isObj(o.todos)) {
    for (const [date, items] of Object.entries(o.todos)) {
      if (!isDateKey(date) || !Array.isArray(items)) continue;
      for (const t of items.filter(isObj)) {
        const rule = rules.get(str(t.ruleId));
        if (rule) {
          if (t.done === true && weekdayMatches(rule, date)) rule.doneDates.push(date);
        } else if (isTime(t.startTime)) {
          data.schedule.push(...list([{ ...t, title: t.text, date, start: t.startTime, end: t.endTime, place: t.location }], readSchedule));
        } else {
          data.todos.push(...list([{ ...t, date }], readTodo));
        }
      }
    }
  }
  data.rules = [...rules.values()];
  const memo = (text: unknown, date: string | null) => {
    if (str(text).trim()) data.memos.push({ id: newId(), text: str(text), date, updatedAt: 0 });
  };
  memo(o.freeMemo, null);
  memo(o.quickMemo, null);
  if (isObj(o.dailyMemos)) for (const [d, text] of Object.entries(o.dailyMemos)) if (isDateKey(d)) memo(text, d);
  data.ddays = list(o.ddays, readDday);
  if (str(o.motto).trim()) data.settings.motto = str(o.motto);
  if (isObj(o.settings)) {
    if (isTime(o.settings.targetTime)) data.settings.goalTime = o.settings.targetTime;
    data.settings.lined = o.settings.noteStyle === "lined";
  }
  return readData(data as unknown as Obj);
}
const weekdayMatches = (r: RepeatRule, date: string) => r.repeat === "daily" || weekday(r.startDate) === weekday(date);

/* ---------- 파일로 내보내고 불러오기 ---------- */

export function exportText(data: AppData): string {
  return JSON.stringify({ app: "deskmate", ...data }, null, 2);
}

/** 데스크메이트 파일이 아니면 이유를 담아 오류를 낸다. 지금 데이터는 건드리지 않는다. */
export function parseBackup(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("파일을 읽을 수 없어요. 데스크메이트에서 내보낸 .json 파일인지 확인해 주세요.");
  }
  if (isObj(raw)) {
    if (raw.version === 1 && Array.isArray(raw.todos) && Array.isArray(raw.memos)) return readData(raw);
    if (isObj(raw.todos) && Array.isArray(raw.repeatRules)) return readLegacy(raw);
  }
  throw new Error("데스크메이트 파일이 아니에요. 지금 내용은 바뀌지 않았어요.");
}

/* ---------- 브라우저 저장 ---------- */

export function loadLocal(): { data: AppData; problem: string | null } {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { data: emptyData(), problem: null };
    return { data: parseBackup(raw), problem: null };
  } catch {
    if (raw === null) {
      return { data: emptyData(), problem: "이 브라우저는 저장을 막고 있어요. 창을 닫으면 내용이 사라져요." };
    }
    try { localStorage.setItem(BROKEN_KEY, raw); } catch { /* 공간이 없으면 넘어간다 */ }
    return { data: emptyData(), problem: "저장된 내용을 읽지 못해 새로 시작했어요. 백업 파일이 있으면 불러와 주세요." };
  }
}

export function saveLocal(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
