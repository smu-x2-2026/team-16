"use client";
import { useRef, useState } from "react";
import { sizeOf } from "@/lib/mini";
import type { MiniSettings } from "@/lib/types";

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] };

/** 사진에서 작은 창에 보일 자리를 끌어서 맞춘다. 손을 뗄 때 한 번만 저장한다. */
export default function FocusPicker({ mini, onChange }: { mini: MiniSettings; onChange: (focus: Pick<MiniSettings, "focusX" | "focusY">) => void }) {
  const [draft, setDraft] = useState<{ focusX: number; focusY: number } | null>(null);
  const start = useRef<{ x: number; y: number; focusX: number; focusY: number } | null>(null);
  const shown = draft ?? mini;
  const { width, height } = sizeOf();
  if (!mini.image) return null;

  return (
    <div className="flex items-center gap-3">
      <div role="group" tabIndex={0} aria-label="작은 창에 보일 자리. 끌거나 화살표 키로 맞춰요."
        className="relative w-[150px] shrink-0 cursor-grab touch-none overflow-hidden rounded-xl border-2 border-line active:cursor-grabbing"
        style={{ aspectRatio: `${width} / ${height}` }}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY, focusX: mini.focusX, focusY: mini.focusY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          const s = start.current;
          if (!s) return;
          const box = e.currentTarget.getBoundingClientRect();
          // 그림을 오른쪽으로 끌면 그림의 왼쪽이 더 보인다
          setDraft({ focusX: clamp(s.focusX - ((e.clientX - s.x) / box.width) * 100), focusY: clamp(s.focusY - ((e.clientY - s.y) / box.height) * 100) });
        }}
        onPointerUp={() => { start.current = null; if (draft) onChange(draft); setDraft(null); }}
        onPointerCancel={() => { start.current = null; setDraft(null); }}
        onKeyDown={(e) => {
          const step = KEYS[e.key];
          if (!step) return;
          e.preventDefault();
          onChange({ focusX: clamp(mini.focusX + step[0]), focusY: clamp(mini.focusY + step[1]) });
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 이 컴퓨터에 저장된 그림이라 최적화 서버를 쓰지 않는다 */}
        <img src={mini.image} alt="" draggable={false} className="size-full object-cover" style={{ objectPosition: `${shown.focusX}% ${shown.focusY}%` }} />
      </div>
      <p className="text-[13px] leading-relaxed text-muted">그림을 끌어서 보이고 싶은 곳을 맞춰 주세요. 판이 덮는 곳은 가려져요.</p>
    </div>
  );
}
