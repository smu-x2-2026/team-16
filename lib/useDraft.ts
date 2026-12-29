"use client";
import { useEffect, useRef, useState } from "react";

/**
 * 끌거나 막대를 움직이는 동안에는 화면에만 바로 보여 주고, 손을 멈추면 잠시 뒤 한 번만 저장한다.
 * 그림이 든 설정은 저장할 때마다 몇 MB를 쓰기 때문에, 움직일 때마다 저장하면 화면이 끊긴다.
 * 저장된 값이 다른 데서 바뀌면(되돌리기, 다른 창, 저장해 둔 모양 적용) 그 값을 따른다.
 */
export function useDraft<T>(saved: T, save: (value: T) => void, wait = 250): [T, (next: T) => void] {
  const [draft, setDraft] = useState<{ base: T; value: T } | null>(null);
  const live = draft && draft.base === saved ? draft : null;
  const pending = useRef<{ value: T } | null>(null);

  useEffect(() => {
    if (!live) { pending.current = null; return; }
    pending.current = { value: live.value };
    const timer = setTimeout(() => { pending.current = null; save(live.value); }, wait);
    return () => clearTimeout(timer);
  }, [live, save, wait]);
  // 화면을 떠날 때 아직 저장하지 않은 것이 있으면 저장한다
  useEffect(() => () => { if (pending.current) save(pending.current.value); }, [save]);

  return [live ? live.value : saved, (next) => setDraft({ base: saved, value: next })];
}
