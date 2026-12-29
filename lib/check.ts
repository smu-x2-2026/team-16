/** 사용자가 적은 것을 저장하기 전에 확인한다. 문제가 있으면 화면에 보여 줄 쉬운 안내 문장을, 없으면 null을 돌려준다. */
import defaults from "@/data/defaults.json";
import { isDateKey } from "./date";

export const LIMITS = defaults.limits;

/** 글이 비었거나 너무 긴지. empty는 비었을 때 보여 줄 문장 */
export function checkText(value: string, max: number, empty: string): string | null {
  const text = value.trim();
  if (!text) return empty;
  return checkLength(text, max);
}
export function checkLength(value: string, max: number): string | null {
  const size = value.trim().length;
  return size > max ? `${max}자까지 적을 수 있어요. 지금 ${size}자라서 ${size - max}자를 줄여 주세요.` : null;
}

export function checkDay(key: string): string | null {
  if (!key) return "날짜를 연도까지 모두 골라 주세요.";
  const year = Number(key.split("-")[0]);
  if (!(year >= LIMITS.yearMin && year <= LIMITS.yearMax)) return `연도를 확인해 주세요. ${LIMITS.yearMin}년부터 ${LIMITS.yearMax}년까지 넣을 수 있어요.`;
  return isDateKey(key) ? null : "없는 날짜예요. 날짜를 다시 골라 주세요.";
}

/** 하루 종일(start가 null)이 아니면 시작과 끝을 모두 적어야 하고, 끝이 더 늦어야 한다 */
export function checkTimes(start: string | null, end: string | null): string | null {
  if (start === null) return null;
  if (!start || !end) return "시작과 끝 시각을 모두 적어 주세요.";
  return end <= start ? "끝나는 시각이 시작보다 늦어야 해요." : null;
}
