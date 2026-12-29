/** 분위기(화면의 재질감). 목록과 값은 data/skins.json에, 그리는 방법은 app/globals.css의 "분위기"에 있다. */
import config from "@/data/skins.json";
import { designOf, freshLook, skinTheme } from "./storage";
import type { BigBackground, CardStyle, Settings, Skin, SkinLook, Theme } from "./types";

export interface SkinInfo {
  id: Skin; name: string; about: string;
  theme?: Pick<Theme, "accent" | "bg" | "text">;
  background?: Partial<BigBackground>;
  card?: CardStyle;
  buttons?: Settings["big"]["buttons"];
  /** 그 분위기의 기본 캐릭터 그림(public 아래 주소). 사용자가 그림을 넣지 않았을 때 큰 화면에 보인다. */
  character?: string;
  /** 보조색. '지금'을 나타내는 것에만 쓴다 */
  sub?: string;
}
export const SKINS = config.skins as SkinInfo[];

/** 그 분위기의 보조색. 없으면 포인트 색을 그대로 쓴다. 화면에는 --accent2로 전해진다. */
/** 유리 조절을 화면에 넘기는 값. --glass-o는 투명도 줄이기, --glass-c는 대비 높이기(둘 다 0~1) */
export const glassVars = (g: { solid: number; contrast: number }): Record<string, number> => ({ "--glass-o": g.solid, "--glass-c": g.contrast });
/** 막대를 올린 것만 띄어 적는 표시(예: "solid contrast"). 올리지 않은 쪽은 원래 모습을 그대로 둔다. */
export const glassMark = (g: { solid: number; contrast: number }): string | undefined =>
  [g.solid > 0 && "solid", g.contrast > 0 && "contrast"].filter(Boolean).join(" ") || undefined;

/** 그 분위기의 기본 캐릭터 그림. 없으면 null(직접 그린 기본 곰 얼굴을 쓴다) */
export const skinCharacter = (id: Skin): string | null => SKINS.find((s) => s.id === id)?.character ?? null;

export const skinSub = (id: Skin): string => SKINS.find((s) => s.id === id)?.sub ?? "var(--accent)";

export { skinTheme };

/** 지금 화면의 꾸밈을 분위기 하나의 묶음으로 떼어 낸다 */
export const keepLook = (s: Settings): SkinLook =>
  ({ theme: s.theme, font: s.font, sticker: s.sticker, big: s.big, mini: designOf(s.mini), bigPresets: s.bigPresets, miniPresets: s.miniPresets });

/** 꾸밈 묶음을 화면에 펼친다. 칸 배치(옆줄에 둔 칸)와 작은 창의 "항상 위"는 지금 것을 그대로 둔다. */
const openLook = (s: Settings, id: Skin, look: SkinLook): Partial<Settings> => ({
  skin: id, theme: look.theme, font: look.font, sticker: look.sticker,
  big: { ...look.big, side: s.big.side }, mini: { ...look.mini, pinned: s.mini.pinned },
  bigPresets: look.bigPresets, miniPresets: look.miniPresets,
});

/**
 * 분위기를 바꾼다. 분위기는 통째로 바뀐다: 색, 배경, 칸 모양, 단추 모양, 글꼴, 캐릭터 그림, 소품, 작은 창 꾸미기, 내 모양 목록.
 * 지금 분위기에서 꾸민 것은 그 분위기에 간직해 두었다가 돌아오면 그대로 다시 펼친다. 처음 고른 분위기는 그 분위기의 처음 모습으로 열린다.
 * 따라가는 것은 칸 배치와 할 일 같은 내용뿐이다.
 */
export function switchSkin(s: Settings, to: Skin): Partial<Settings> {
  const id: Skin = SKINS.some((x) => x.id === to) ? to : "flat";
  if (id === s.skin) return {};
  const looks = { ...s.looks, [s.skin]: keepLook(s) };
  const next = looks[id] ?? freshLook(id, s.big.side);
  delete looks[id];
  return { ...openLook(s, id, next), looks };
}

/** 지금 분위기를 그 분위기의 처음 모습으로 되돌린다. 저장해 둔 내 모양은 지우지 않는다. */
export function resetSkin(s: Settings): Partial<Settings> {
  return openLook(s, s.skin, { ...freshLook(s.skin, s.big.side), bigPresets: s.bigPresets, miniPresets: s.miniPresets });
}
