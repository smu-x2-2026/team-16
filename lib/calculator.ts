export type Op = "+" | "-" | "*" | "/";
/**
 * current: 화면에 크게 보이는 수. parts: 지금까지 누른 식(예: ["2", "+", "3", "*"]). 늘 기호로 끝나거나 비어 있다.
 * fresh: 다음에 누르는 숫자가 새 수의 시작인지.
 */
export interface Calc { current: string; parts: string[]; fresh: boolean }
export type CalcKey = Op | "=" | "C" | "back" | "%" | "." | `${number}`;

export const EMPTY_CALC: Calc = { current: "0", parts: [], fresh: true };
export const CALC_ERROR = "0으로 나눌 수 없어요";

const first = (op: string) => op === "*" || op === "/";
const tidy = (v: number) => String(Number(v.toPrecision(12)));

/** 식을 계산한다. 곱하기·나누기를 먼저, 같은 순위끼리는 앞에서부터. 0으로 나누면 null */
function solve(parts: string[]): number | null {
  const sum: number[] = [Number(parts[0])];
  for (let i = 1; i < parts.length; i += 2) {
    const n = Number(parts[i + 1]);
    const op = parts[i];
    if (op === "/" && n === 0) return null;
    if (first(op)) sum.push(op === "*" ? sum.pop()! * n : sum.pop()! / n);
    else sum.push(op === "+" ? n : -n);
  }
  return sum.reduce((a, b) => a + b, 0);
}

export function press(state: Calc, key: CalcKey): Calc {
  const s = state.current === CALC_ERROR ? EMPTY_CALC : state;
  if (key === "C") return EMPTY_CALC;
  if (/^\d$/.test(key) || key === ".") {
    if (s.fresh) return { ...s, current: key === "." ? "0." : key, fresh: false };
    if (key === "." && s.current.includes(".")) return s;
    if (s.current.replace(/\D/g, "").length >= 12) return s;
    return { ...s, current: s.current === "0" && key !== "." ? key : s.current + key };
  }
  if (key === "back") {
    if (s.fresh) return s;
    const cut = s.current.slice(0, -1);
    return { ...s, current: cut === "" || cut === "-" ? "0" : cut };
  }
  if (key === "%") return { ...s, current: tidy(Number(s.current) / 100), fresh: false };

  const fail: Calc = { ...EMPTY_CALC, current: CALC_ERROR };
  if (key === "=") {
    if (!s.parts.length) return s;
    const v = solve([...s.parts, s.current]);
    return v === null ? fail : { ...EMPTY_CALC, current: tidy(v) };
  }
  // 기호를 잇달아 누르면 마지막 기호만 바꾼다. 아니면 방금 적은 수를 식에 붙인다.
  const nums = s.parts.length && s.fresh ? s.parts.slice(0, -1) : [...s.parts, tidy(Number(s.current))];
  // 더하기·빼기를 누르면 지금까지의 합을, 곱하기·나누기를 누르면 이어지는 곱셈 묶음만 보여 준다(2+3×에서는 3).
  let from = 0;
  if (first(key)) for (let i = 1; i < nums.length; i += 2) if (!first(nums[i])) from = i + 1;
  const shown = solve(nums.slice(from));
  return shown === null ? fail : { current: tidy(shown), parts: [...nums, key], fresh: true };
}
