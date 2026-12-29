export type Op = "+" | "-" | "*" | "/";
export interface Calc { current: string; prev: string | null; op: Op | null; fresh: boolean }
export type CalcKey = Op | "=" | "C" | "back" | "%" | "." | `${number}`;

export const EMPTY_CALC: Calc = { current: "0", prev: null, op: null, fresh: true };
export const CALC_ERROR = "0으로 나눌 수 없어요";

function run(a: number, b: number, op: Op): string {
  if (op === "/" && b === 0) return CALC_ERROR;
  const v = op === "+" ? a + b : op === "-" ? a - b : op === "*" ? a * b : a / b;
  return String(Number(v.toPrecision(12)));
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
  if (key === "%") return { ...s, current: String(Number((Number(s.current) / 100).toPrecision(12))), fresh: false };
  const pending = s.prev !== null && s.op !== null;
  if (key === "=") {
    return pending ? { current: run(Number(s.prev), Number(s.current), s.op!), prev: null, op: null, fresh: true } : s;
  }
  const value = pending && !s.fresh ? run(Number(s.prev), Number(s.current), s.op!) : s.current;
  if (value === CALC_ERROR) return { ...EMPTY_CALC, current: CALC_ERROR };
  return { current: value, prev: value, op: key as Op, fresh: true };
}
