"use client";
import { useState } from "react";
import { EMPTY_CALC, press, type CalcKey } from "@/lib/calculator";

const KEYS: [CalcKey, string, string?][] = [
  ["C", "C", "모두 지우기"], ["back", "⌫", "하나 지우기"], ["%", "%", "퍼센트"], ["/", "÷", "나누기"],
  ["7", "7"], ["8", "8"], ["9", "9"], ["*", "×", "곱하기"],
  ["4", "4"], ["5", "5"], ["6", "6"], ["-", "−", "빼기"],
  ["1", "1"], ["2", "2"], ["3", "3"], ["+", "+", "더하기"],
  ["0", "0"], [".", ".", "점"], ["=", "=", "계산"],
];
const SIGN: Record<string, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };
const FROM_KEYBOARD: Record<string, CalcKey> = { Backspace: "back", Escape: "C", Delete: "C" };

export default function CalcWidget() {
  const [calc, setCalc] = useState(EMPTY_CALC);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = FROM_KEYBOARD[e.key] ?? KEYS.find(([k]) => k === e.key)?.[0];
    if (!key) return;
    e.preventDefault();
    setCalc((c) => press(c, key));
  };
  return (
    <div className="flex h-full flex-col gap-2" onKeyDown={onKey}>
      <div className="shrink-0 rounded-xl bg-soft px-3 py-1.5 text-right" role="status">
        {/* 식이 길면 방금 누른 뒤쪽이 보이게 한다 */}
        <div className="flex h-4 justify-end overflow-hidden text-xs whitespace-nowrap text-muted tabular-nums"><span>{calc.parts.map((p) => SIGN[p] ?? p).join(" ")}</span></div>
        <div className={`overflow-x-auto whitespace-nowrap font-bold tabular-nums ${calc.current.length > 11 ? "text-base leading-8" : "text-2xl"}`}>{calc.current}</div>
      </div>
      <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-4 gap-1">
        {KEYS.map(([key, label, name]) => (
          <button key={key} aria-label={name} onClick={() => setCalc((c) => press(c, key))}
            className={`btn min-h-7! text-base ${key === "0" ? "col-span-2" : ""} ${key === "=" ? "btn-main" : /[\d.]/.test(key) ? "" : "bg-soft text-accent-ink"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
