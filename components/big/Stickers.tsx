"use client";
import { createContext, useContext } from "react";
import { clampSticker } from "@/lib/big";
import { tidyAngle } from "@/lib/mini";
import type { BigAnchor, BigSticker } from "@/lib/types";

/** 큰 화면의 소품. 칸(Card)마다 자기에게 붙은 소품을 그리고, 꾸미는 중에는 끌어서 옮긴다. */
export interface Board {
  stickers: BigSticker[];
  /** 꾸미기의 그림 칸을 열어 둔 동안에만 소품을 잡을 수 있다. 평소에는 소품이 클릭을 막지 않는다. */
  editing: boolean;
  picked: string | null;
  onPick: (id: string | null) => void;
  onChange: (next: BigSticker[]) => void;
}
const BoardContext = createContext<Board | null>(null);
export const StickerBoard = BoardContext.Provider;

type Mode = "move" | "resize" | "rotate";
const KEY_STEP: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * 소품을 붙일 칸을 고른다. 소품의 가운데가 올라간 칸이 먼저고,
 * 가운데가 칸 밖이어도 소품이 칸에 걸쳐 있으면(가장 가까운 칸까지의 거리가 reach 안이면) 그 칸에 붙인다.
 * 머리를 칸 위에 걸쳐 놓았을 때 칸을 옮기면 머리도 따라가야 하기 때문이다. 어디에도 걸치지 않으면 화면에 붙인다.
 */
function spotAt(x: number, y: number, reach: number) {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest("[data-sticker]")) continue;
    const spot = el.closest<HTMLElement>("[data-anchor]");
    if (!spot) continue;
    if (spot.dataset.anchor !== "page") return { anchor: spot.dataset.anchor as BigAnchor, rect: spot.getBoundingClientRect() };
    break;
  }
  let best: { anchor: BigAnchor; rect: DOMRect } | null = null;
  let near = reach;
  for (const spot of document.querySelectorAll<HTMLElement>("[data-anchor]")) {
    const rect = spot.getBoundingClientRect();
    if (spot.dataset.anchor === "page") { if (!best) best = { anchor: "page", rect }; continue; }
    const far = Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom));
    if (far < near) { near = far; best = { anchor: spot.dataset.anchor as BigAnchor, rect }; }
  }
  return best;
}

export function Stickers({ anchor, front }: { anchor: BigAnchor; front: boolean }) {
  const board = useContext(BoardContext);
  if (!board) return null;
  return <>{board.stickers.filter((s) => s.anchor === anchor && s.front === front).map((s) => <One key={s.id} s={s} board={board} />)}</>;
}

function One({ s, board }: { s: BigSticker; board: Board }) {
  const { editing } = board;
  const on = editing && board.picked === s.id;
  const set = (patch: Partial<BigSticker>) =>
    board.onChange(board.stickers.map((x) => (x.id === s.id ? clampSticker({ ...x, ...patch }) : x)));

  const grab = (mode: Mode) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    board.onPick(s.id);
    const el = e.currentTarget.closest<HTMLElement>("[data-sticker]")!;
    el.focus({ preventScroll: true });
    const box = el.getBoundingClientRect();
    const reach = Math.min(box.width, box.height) / 2;
    const center = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const from = { x: e.clientX, y: e.clientY, far: Math.max(8, Math.hypot(e.clientX - center.x, e.clientY - center.y)) };
    // 끄는 동안 소품이 다른 칸으로 옮겨 붙으면 이 요소가 새로 그려진다. 그래도 끊기지 않게 창 전체에서 움직임을 듣는다.
    const move = (ev: PointerEvent) => {
      if (mode === "move") {
        const p = { x: center.x + ev.clientX - from.x, y: center.y + ev.clientY - from.y };
        const spot = spotAt(p.x, p.y, reach);
        if (spot && spot.rect.width && spot.rect.height) {
          set({ anchor: spot.anchor, x: (p.x - spot.rect.left) / spot.rect.width, y: (p.y - spot.rect.top) / spot.rect.height });
        }
      } else if (mode === "resize") {
        set({ w: (s.w * Math.hypot(ev.clientX - center.x, ev.clientY - center.y)) / from.far });
      } else {
        set({ rot: tidyAngle((Math.atan2(ev.clientY - center.y, ev.clientX - center.x) * 180) / Math.PI + 90, true) });
      }
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = KEY_STEP[e.key];
    if (step) set({ x: s.x + step[0] * 0.02, y: s.y + step[1] * 0.02 });
    else if (e.key === "+" || e.key === "=") set({ w: s.w + 8 });
    else if (e.key === "-") set({ w: s.w - 8 });
    else if (e.key === "[") set({ rot: tidyAngle(s.rot - 5) });
    else if (e.key === "]") set({ rot: tidyAngle(s.rot + 5) });
    else if (e.key === "Delete" || e.key === "Backspace") { board.onChange(board.stickers.filter((x) => x.id !== s.id)); board.onPick(null); }
    else return;
    e.preventDefault();
  };

  const handle = { onPointerDown: grab("move"), onKeyDown: onKey, onFocus: () => board.onPick(s.id), role: "button", tabIndex: 0,
    "aria-pressed": on, "aria-label": "소품. 끌어서 옮기고, 화살표 키로 옮기고, 더하기 빼기 키로 크기를 바꾸고, 대괄호 키로 기울여요." } as const;

  return (
    <div data-sticker={s.id} {...(editing ? handle : { "aria-hidden": true })}
      className={`absolute ${on ? "z-[6]" : s.front ? "z-[2]" : "-z-[2]"} ${editing ? "cursor-move touch-none rounded-md outline-offset-2 outline-dashed " + (on ? "outline-2 outline-accent-ink" : "outline-1 outline-transparent hover:outline-accent-ink/60") : "pointer-events-none"}`}
      style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: s.w, aspectRatio: s.ratio, transform: `translate(-50%, -50%) rotate(${s.rot}deg)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에 저장된 그림이라 최적화 서버를 쓰지 않는다 */}
      <img src={s.image} alt="" draggable={false} className="pointer-events-none size-full select-none drop-shadow-md" style={{ transform: s.flip ? "scaleX(-1)" : undefined }} />
      {on && (
        <>
          <span aria-hidden="true" title="크기 바꾸기" onPointerDown={grab("resize")}
            className="absolute -right-2.5 -bottom-2.5 size-5 cursor-nwse-resize rounded-full border-2 border-accent-ink bg-white shadow" />
          <span aria-hidden="true" title="기울이기" onPointerDown={grab("rotate")}
            className="absolute -top-7 left-1/2 grid size-5 -translate-x-1/2 cursor-grab place-items-center rounded-full border-2 border-accent-ink bg-accent-ink text-[11px] leading-none text-white shadow active:cursor-grabbing">↻</span>
        </>
      )}
    </div>
  );
}
