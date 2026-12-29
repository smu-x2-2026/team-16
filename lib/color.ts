import defaults from "@/data/defaults.json";
import type { Theme } from "./types";

export const MIN_CONTRAST = defaults.minContrast;
type Rgb = [number, number, number];

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** a에 b를 t만큼(0~1) 섞는다 */
export function mix(a: string, b: string, t: number): string {
  const A = rgb(a);
  const B = rgb(b);
  return "#" + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, "0")).join("");
}
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** 두 색의 밝기 차이(1~21). 4.5 이상이면 작은 글자도 읽을 수 있다. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const isDark = (hex: string) => luminance(hex) < 0.18;

function surfaces(t: Pick<Theme, "accent" | "bg">) {
  const dark = isDark(t.bg);
  return {
    bg: t.bg,
    surface: mix(t.bg, "#ffffff", dark ? 0.06 : 0.8),
    soft: mix(t.bg, t.accent, dark ? 0.2 : 0.14),
  };
}
/** 글자가 놓일 수 있는 모든 바탕에서 가장 나쁜 값 */
export function worstContrast(t: Pick<Theme, "accent" | "bg" | "text">): number {
  return Math.min(...Object.values(surfaces(t)).map((s) => contrast(t.text, s)));
}
export const isReadable = (t: Pick<Theme, "accent" | "bg" | "text">) => worstContrast(t) >= MIN_CONTRAST;

/** color가 모든 바탕에서 읽힐 때까지 검정이나 흰색 쪽으로 옮긴다 */
function readable(color: string, grounds: string[]): string {
  const ok = (c: string) => grounds.every((g) => contrast(c, g) >= MIN_CONTRAST);
  const worst = (c: string) => Math.min(...grounds.map((g) => contrast(c, g)));
  const target = worst("#000000") >= worst("#ffffff") ? "#000000" : "#ffffff";
  for (let t = 0; t <= 1; t += 0.04) {
    const c = mix(color, target, t);
    if (ok(c)) return c;
  }
  return target;
}
export function fixText(t: Pick<Theme, "accent" | "bg" | "text">): string {
  return readable(t.text, Object.values(surfaces(t)));
}

export function palette(t: Theme): Record<`--${string}`, string> {
  const s = surfaces(t);
  const grounds = Object.values(s);
  const text = fixText(t);
  return {
    "--bg": s.bg,
    "--surface": s.surface,
    "--soft": s.soft,
    "--line": mix(t.bg, t.accent, 0.32),
    "--edge": mix(s.surface, text, 0.55),
    "--accent": t.accent,
    "--on-accent": contrast("#ffffff", t.accent) >= MIN_CONTRAST ? "#ffffff" : readable(mix(t.accent, "#000000", 0.6), [t.accent]),
    "--accent-ink": readable(t.accent, grounds),
    "--ink": text,
    "--muted": readable(mix(text, t.bg, 0.4), grounds),
    "--danger": readable("#c93b4b", grounds),
    // "클레이" 분위기에서 튀어나오고 들어간 느낌을 내는 그림자 색(어두운 쪽, 밝은 쪽). 어두운 배경에서는 밝은 쪽을 아주 약하게 쓴다.
    "--nm-d": mix(t.bg, "#000000", isDark(t.bg) ? 0.5 : 0.15),
    "--nm-l": mix(t.bg, "#ffffff", isDark(t.bg) ? 0.09 : 0.85),
  };
}
