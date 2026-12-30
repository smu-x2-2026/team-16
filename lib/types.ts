export type WidgetId = "todo" | "schedule" | "memo" | "calendar" | "dday" | "calc";

/** 하루짜리 할 일 */
export interface Todo { id: string; text: string; date: string; done: boolean }

/** 매일·매주 되풀이하는 할 일. 날짜마다 복사하지 않고 규칙 하나로 계산한다. */
export interface RepeatRule {
  id: string;
  text: string;
  repeat: "daily" | "weekly";
  startDate: string;
  /** 이 날짜부터는 나오지 않는다 */
  endDate: string | null;
  doneDates: string[];
  skipDates: string[];
}

/** start가 null이면 종일 일정 */
export interface ScheduleItem {
  id: string; title: string; date: string;
  start: string | null; end: string | null;
  place: string; done: boolean;
}

/** date가 null이면 자유 메모 */
export interface Memo { id: string; text: string; date: string | null; updatedAt: number }

export interface Dday { id: string; title: string; date: string; pinned: boolean }

export interface Theme { id: string; name: string; accent: string; bg: string; text: string }

export interface LayoutItem { id: WidgetId; x: number; y: number; w: number; h: number }

/**
 * 작은 창 안에서의 자리. 위젯 크기가 바뀌어도 같은 모양이 되도록 위젯 너비·높이에 대한 비율로 적는다.
 * 0보다 작거나 1보다 크면 위젯 밖(여유 공간)에 걸쳐 놓인 것이다.
 */
export interface MiniPlace {
  /** 왼쪽 위 모서리. x는 위젯 너비, y는 위젯 높이에 대한 비율 */
  x: number;
  y: number;
  /** 너비. 위젯 너비에 대한 비율. 높이는 그림 비율을 따른다. */
  w: number;
  /** 기울기(도). 시계 방향이 +. 그림의 가운데를 축으로 돈다. */
  rot: number;
  /** 좌우 뒤집기 */
  flip: boolean;
}

/** 사용자가 덧붙인 소품 그림 */
export interface MiniSticker extends MiniPlace {
  id: string;
  image: string;
  /** 그림의 가로÷세로 */
  ratio: number;
  /** true면 판 앞에, false면 판 뒤에 놓인다 */
  front: boolean;
}

/** 작은 창에 보일 수 있는 칸 */
export type MiniTab = "todo" | "schedule" | "memo";
/** 숨길 수 있는 창 단추. 닫기 단추는 늘 보인다(없으면 작은 창을 끌 방법이 없다). */
export type MiniButton = "pin" | "expand";

/** 고른 글꼴. 큰 화면과 작은 창이 각자 하나씩 가진다. */
export interface FontChoice {
  /** data/mini.json의 fonts에 있는 id, 또는 사용자가 넣은 글꼴을 쓸 때는 "custom" */
  font: string;
  /** 사용자가 넣은 글꼴 파일. 파일 자체는 용량이 커서 따로 보관하고(lib/fontStore.ts) 여기에는 이름표만 둔다. */
  custom: { id: string; name: string } | null;
}

/** 작은 창의 글자 모양 */
export interface MiniTextLook extends FontChoice {
  /** 글자 크기 배율(1이 기본) */
  scale: number;
  /** 글자색. null이면 테마 색. 읽기 어려운 색은 보여 줄 때 알아서 고친다. */
  color: string | null;
}

/** 단추(창 단추, 칸 고르기, 체크 칸)의 모양 */
export interface MiniButtonLook {
  /** soft: 둥근 네모 · circle: 동그라미 · square: 네모 */
  shape: "soft" | "circle" | "square";
  /** 단추 색. null이면 테마의 포인트 색 */
  color: string | null;
  /** true면 단추 바탕을 칠하지 않는다. 그림이나 배경과 구분되지 않게 섞인다. */
  clear: boolean;
  /** line: 선 그림 · emoji: 그림 문자 */
  icons: "line" | "emoji";
  hidden: MiniButton[];
}

/** 할 일 판의 모양 */
export interface MiniPanelLook {
  /** card: 네모 판 · bubble: 말풍선 · none: 판 없이 글자와 칸만 */
  shape: "card" | "bubble" | "none";
  /** 판의 자리와 크기(비율). null이면 기본 자리 */
  box: { x: number; y: number; w: number; h: number } | null;
  /** 판 색. null이면 테마 색 */
  color: string | null;
  /** 판 바탕의 불투명한 정도(0~1). 글자는 흐려지지 않는다. */
  opacity: number;
  /** 할 일·일정·메모 줄 바탕의 불투명한 정도(0~1). 0이면 줄 바탕이 완전히 비친다. 글자는 흐려지지 않는다. */
  rows: number;
  /** 모서리 둥글기(px) */
  radius: number;
  border: boolean;
}

/** 작은 창(앱 전용) 설정. 기준값은 data/mini.json에 있다. */
export interface MiniSettings {
  /** 작은 창의 그림. 큰 화면의 그림(sticker)과는 따로다. 없으면 기본 캐릭터를 쓴다. */
  image: string | null;
  /** cutout: 배경 없는 그림(캐릭터만 보임) · photo: 배경 있는 사진(둥근 카드) */
  kind: "cutout" | "photo";
  /** 사진에서 보여 줄 자리(0~100) */
  focusX: number;
  focusY: number;
  /** 배경 없는 그림을 사용자가 옮기거나 키운 자리. null이면 알아서 놓는다. */
  place: MiniPlace | null;
  /** true면 캐릭터 그림을 판 앞에 놓는다(머리를 판 위에 올릴 때). */
  front: boolean;
  stickers: MiniSticker[];
  panel: MiniPanelLook;
  text: MiniTextLook;
  buttons: MiniButtonLook;
  /** 보일 칸과 순서. 하나 이상 */
  tabs: MiniTab[];
  /** 다른 창 위에 항상 떠 있기 */
  pinned: boolean;
}

/** 꾸민 모양 전체. "항상 위"처럼 창의 상태는 들어가지 않는다. */
export type MiniDesign = Omit<MiniSettings, "pinned">;
/** 이름을 붙여 저장해 둔 모양 */
export interface MiniPreset { id: string; name: string; design: MiniDesign }

/* ---------- 큰 화면 꾸미기. 기준값은 data/big.json에 있다. ---------- */

/** 칸의 모양. card: 네모 · bubble: 말풍선 · glass: 뒤가 비치는 판 */
export type CardShape = "card" | "bubble" | "glass";
/** 모양을 따로 고를 수 있는 곳. side는 왼쪽 옆줄 */
export type CardSpot = WidgetId | "side";
/** 소품을 붙여 두는 곳. 붙여 둔 칸이 움직이면 소품도 따라간다. page는 화면 전체 */
export type BigAnchor = CardSpot | "page";

/** 큰 화면의 소품 */
export interface BigSticker {
  id: string;
  image: string;
  /** 그림의 가로÷세로 */
  ratio: number;
  anchor: BigAnchor;
  /** 그림 가운데의 자리. 붙여 둔 칸의 너비·높이에 대한 비율. 0보다 작거나 1보다 크면 칸 밖에 걸친 것이다. */
  x: number;
  y: number;
  /** 너비(px) */
  w: number;
  /** 기울기(도). 시계 방향이 + */
  rot: number;
  flip: boolean;
  /** true면 칸 앞에, false면 칸 뒤에 놓인다 */
  front: boolean;
}

export interface BigBackground {
  /** color: 테마 배경색만 · pattern: 무늬 · image: 내 그림 */
  kind: "color" | "pattern" | "image";
  /** data/big.json의 background.patterns에 있는 id */
  pattern: string;
  image: string | null;
  /** 내 그림 위에 배경색을 덮는 정도(0~). 글자가 잘 보이게 한다. */
  veil: number;
}

/** 칸 하나의 모양 */
export interface CardStyle {
  shape: CardShape;
  /** 모서리 둥글기(px) */
  radius: number;
  border: boolean;
  /** 비치는 판의 불투명한 정도(0~1) */
  glass: number;
}

/** 모든 칸의 기본 모양과, 칸마다 따로 고른 것 */
export interface BigCardLook extends CardStyle {
  /** 칸마다 따로 고른 것만 담는다. 여기에 없는 것은 기본 모양을 따른다. */
  each: Partial<Record<CardSpot, Partial<CardStyle>>>;
}

export interface BigSettings {
  background: BigBackground;
  card: BigCardLook;
  stickers: BigSticker[];
  /** 화면 전체의 크기 배율(1이 기본). 글자와 칸이 함께 커진다. */
  scale: number;
  /** 단추 모양. soft: 둥근 네모 · round: 알약 · square: 네모 */
  buttons: "soft" | "round" | "square";
  /** 왼쪽 옆줄에 두는 칸과 순서 */
  side: WidgetId[];
  /** 유리나무 분위기의 유리 조절. 아이폰의 Liquid Glass 설정(투명도 줄이기, 대비 증가)을 본떠 막대로 단계 조절한다. 다른 분위기에서는 쓰이지 않는다. */
  glass: GlassLook;
}
export interface GlassLook {
  /** 투명도 줄이기. 0이면 원래 유리, 1이면 전혀 비치지 않는 판 */
  solid: number;
  /** 대비 높이기. 0이면 원래 모습, 1이면 테두리가 가장 또렷하고 흐린 글자가 가장 진하다 */
  contrast: number;
}

/** 분위기(화면의 재질감). flat: 기본(장식 없는 바탕, 처음 모습) · note: 공책 · soft: 클레이 · glass: 유리나무 · hud: 우주. 목록은 data/skins.json */
export type Skin = "flat" | "note" | "soft" | "glass" | "hud";

/** 큰 화면의 꾸민 모양 전체(할 일 같은 내용은 들어가지 않는다) */
export interface BigLook {
  skin: Skin;
  theme: Theme;
  font: FontChoice;
  /** 캐릭터 그림 */
  sticker: string | null;
  big: BigSettings;
  layout: LayoutItem[];
  hidden: WidgetId[];
}
export interface BigPreset { id: string; name: string; look: BigLook }

/**
 * 분위기 하나가 따로 간직하는 꾸밈. 분위기를 바꾸면 이 묶음이 통째로 바뀌고, 이전 분위기의 글꼴·그림·꾸밈은 따라오지 않는다.
 * 칸 배치(layout, hidden, big.side)와 할 일 같은 내용은 여기에 들지 않고 모든 분위기가 같이 쓴다.
 */
export interface SkinLook {
  theme: Theme;
  font: FontChoice;
  /** 캐릭터 그림 */
  sticker: string | null;
  big: BigSettings;
  mini: MiniDesign;
  bigPresets: BigPreset[];
  miniPresets: MiniPreset[];
}

export interface Settings {
  motto: string;
  goalTime: string;
  lined: boolean;
  sticker: string | null;
  /** 큰 화면의 글꼴. 작은 창의 글꼴(mini.text)과는 따로다. */
  font: FontChoice;
  mini: MiniSettings;
  miniPresets: MiniPreset[];
  big: BigSettings;
  bigPresets: BigPreset[];
  /** 분위기. 큰 화면과 작은 창이 함께 쓴다(색 테마와 같다). */
  skin: Skin;
  theme: Theme;
  /** 지금 고르지 않은 분위기들이 간직한 꾸밈. 지금 분위기의 꾸밈은 위의 theme, font, sticker, big, mini, 내 모양들이다. */
  looks: Partial<Record<Skin, SkinLook>>;
  customThemes: Theme[];
  layout: LayoutItem[];
  hidden: WidgetId[];
}

/** 지난 기록 하나(지우거나 정리한 것) */
export interface PastItem {
  id: string; kind: "todo" | "schedule" | "memo" | "dday"; text: string;
  /** 그것이 놓여 있던 날짜 */
  date: string | null; done: boolean;
  /** 지운 때 */
  at: number;
}
export interface AppData {
  version: 1;
  todos: Todo[];
  rules: RepeatRule[];
  schedule: ScheduleItem[];
  memos: Memo[];
  ddays: Dday[];
  history: PastItem[];
  settings: Settings;
}
