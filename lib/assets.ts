/** 테마(분위기)가 화면에 쓰는 그림과 글꼴 파일의 목록. 인터넷이 끊겨도 보이게 보관하고, 못 받았을 때 알려 주는 데 쓴다. */
import fonts from "@/data/mini.json";
import { SKINS, skinCharacter } from "./skin";
import type { BigBackground, FontChoice, Settings, Skin } from "./types";

/** 배경 무늬 가운데 그림 파일을 쓰는 것. 그리는 곳은 lib/big.ts의 PATTERNS */
const PATTERN_FILES: Record<string, string[]> = {
  tree: ["/backgrounds/glass-tree.webp"],
  cosmos: ["/backgrounds/deep-space.webp"],
  paper: ["/backgrounds/paper-fiber.svg", "/backgrounds/paper-grain.svg"],
};

const fontFiles = (id: string | undefined): string[] => {
  const font = fonts.fonts.find((f) => f.id === id) as { files?: number[] } | undefined;
  return (font?.files ?? []).map((weight) => `/fonts/${id}-${weight}.woff2`);
};

function files(skin: Skin, background: Partial<BigBackground> | undefined, font: FontChoice["font"], ownPicture: boolean): string[] {
  const character = ownPicture ? null : skinCharacter(skin);
  const skinFont = (SKINS.find((s) => s.id === skin) as { font?: string } | undefined)?.font;
  return [...new Set([
    ...(character ? [character] : []),
    ...(background?.kind === "pattern" ? PATTERN_FILES[background.pattern ?? ""] ?? [] : []),
    // 공책의 칸은 배경을 바꿔도 늘 종이 결을 쓴다
    ...(skin === "note" ? PATTERN_FILES.paper : []),
    ...fontFiles(font === "default" ? skinFont : font),
  ])];
}

/** 지금 화면이 쓰는 파일 */
export const assetsOf = (s: Settings): string[] => files(s.skin, s.big.background, s.font.font, !!s.sticker);

/** 모든 테마의 처음 모습이 쓰는 파일. 미리 보관해 두면 인터넷이 없어도 테마를 바꿀 수 있다. */
export const allSkinAssets = (): string[] => [...new Set(SKINS.flatMap((s) => files(s.id, s.background, "default", false)))];
