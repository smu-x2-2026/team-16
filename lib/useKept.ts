"use client";
import { useEffect, useState } from "react";
import { demoNow } from "./store";

/**
 * 쓰다 만 글을 이 브라우저에 잠깐 맡아 둔다. 새로고침하거나 창을 닫았다 열어도 이어서 쓸 수 있다.
 * 기록(deskmate:v1)과는 따로 두어서 백업 파일에는 들어가지 않는다. 체험 화면에서는 맡지 않는다.
 * empty가 true인 값이면 맡아 둔 것을 지운다.
 */
export function useKept<T>(name: string, initial: T, read: (v: unknown) => T | null, empty: (v: T) => boolean) {
  const key = `deskmate:draft:${name}`;
  const [value, setValue] = useState<T>(() => {
    if (demoNow()) return initial;
    try { return read(JSON.parse(localStorage.getItem(key) ?? "null")) ?? initial; } catch { return initial; }
  });
  // 값이 바뀔 때만 적는다. 작은 창과 큰 화면에 같은 칸이 함께 떠 있을 때 서로 지우지 않게 하려는 것이다.
  useEffect(() => {
    if (demoNow()) return;
    try {
      if (empty(value)) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* 저장이 막혀 있으면 화면에만 둔다 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- empty는 늘 같은 일을 하는 함수다
  }, [key, value]);
  return [value, setValue] as const;
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
export const textOf = (v: unknown, name: string): string => (isObj(v) && typeof v[name] === "string" ? (v[name] as string) : "");
