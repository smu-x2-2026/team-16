"use client";
/** 작은 창을 "창답게" 움직이게 하는 두 가지: 끌어서 옮기기, 빈 곳 클릭을 뒤 창으로 넘기기 */
import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import { desktop } from "@/lib/desktop";
import { isSolidAt, MINI, untwist } from "@/lib/mini";
import { alphaMap } from "@/lib/miniImage";

/** 단추나 입력칸이 아닌 곳을 잡고 끌면 창이 따라온다(위쪽 줄이 없어서 직접 만든다) */
export function useWindowDrag(dragging: RefObject<boolean>) {
  const stop = (e: PointerEvent<HTMLElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    desktop()?.dragMini("end");
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || !desktop()) return;
      if ((e.target as Element).closest("button, input, textarea, select, a, label, [data-no-drag]")) return;
      dragging.current = true;
      desktop()?.dragMini("start");
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: () => { if (dragging.current) desktop()?.dragMini("move"); },
    onPointerUp: stop,
    onPointerCancel: stop,
  };
}

interface ClickThrough {
  root: RefObject<HTMLElement | null>;
  picture: RefObject<HTMLImageElement | null>;
  dragging: RefObject<boolean>;
  /** 배경 없는 그림의 주소. 그림 안의 투명한 곳도 빈 곳으로 본다. */
  src: string | null;
  /** 그림이 화면에 그려지는 크기와, 기울기·뒤집기 */
  width: number;
  height: number;
  rot: number;
  flip: boolean;
}

/**
 * 마우스가 그림이나 판 위에 있을 때만 창이 클릭을 받고, 빈 곳에서는 뒤 창으로 넘긴다.
 * data-pass가 붙은 요소는 빈 곳으로 본다. data/mini.json의 clickThrough를 false로 하면 꺼진다.
 */
export function useClickThrough({ root, picture, dragging, src, width, height, rot, flip }: ClickThrough) {
  const alphas = useRef<{ data: Uint8ClampedArray; width: number; height: number } | null>(null);

  useEffect(() => {
    let alive = true;
    alphas.current = null;
    if (src) {
      void alphaMap(src, width, height).then((data) => {
        if (alive && data) alphas.current = { data, width, height };
      });
    }
    return () => { alive = false; };
  }, [src, width, height]);
  // 기울기와 뒤집기는 자주 바뀌지 않지만, 마우스 판정이 늘 지금 값을 쓰도록 따로 담아 둔다
  const turn = useRef({ rot, flip });
  useEffect(() => { turn.current = { rot, flip }; }, [rot, flip]);

  useEffect(() => {
    const app = desktop();
    if (!app || !MINI.clickThrough) return;
    let ignoring: boolean | null = null;
    const setIgnoring = (value: boolean) => {
      if (value === ignoring) return;
      ignoring = value;
      app.setMiniIgnoreMouse(value);
    };
    const solidAt = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y);
      if (!el || el === root.current || el === document.body || el === document.documentElement) return false;
      if (el.closest("[data-pass]") === el) return false;
      const map = alphas.current;
      if (el === picture.current && map) {
        // 기울인 그림도 가운데는 그대로다. 마우스 자리를 기울이기 전 그림 위의 자리로 되돌려서 본다.
        const r = el.getBoundingClientRect();
        const at = untwist({ x, y }, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, map, turn.current);
        return isSolidAt(map.data, map.width, map.height, at.x, at.y);
      }
      return true;
    };
    const onMove = (e: MouseEvent) => { if (!dragging.current) setIgnoring(!solidAt(e.clientX, e.clientY)); };
    const onLeave = () => { if (!dragging.current) setIgnoring(true); };
    document.addEventListener("mousemove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      app.setMiniIgnoreMouse(false);
    };
  }, [root, picture, dragging]);
}
