"use client";
import { useEffect, useRef } from "react";
import { palette } from "@/lib/color";
import { toKey } from "@/lib/date";
import { desktop } from "@/lib/desktop";
import { canvasOf } from "@/lib/mini";
import { useNow, useStore } from "@/lib/store";
import type { AppData } from "@/lib/types";
import MiniStage from "./MiniStage";
import { useMiniScene } from "./useMiniScene";
import { useClickThrough, useWindowDrag } from "./useMiniWindow";

/**
 * 진짜 작은 창. 보이는 것은 MiniStage가 그리고, 여기서는 창답게 움직이는 일(끌기, 빈 곳 클릭 넘기기)만 맡는다.
 * 모양을 바꾸려면 MiniCharacter·MiniPanel을, 자리와 크기의 기본값을 바꾸려면 data/mini.json을 고친다.
 */
export default function MiniApp() {
  const snap = useStore();
  useEffect(() => {
    // 창이 투명하므로 화면 바탕도 비워 둔다
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.overflow = "hidden";
  }, []);
  if (!snap) return null;
  return <Mini data={snap.data} problem={snap.problem} />;
}

function Mini({ data, problem }: { data: AppData; problem: string | null }) {
  const { settings } = data;
  const { mini } = settings;
  const today = toKey(useNow());
  const view = useMiniScene(mini);
  const { scene } = view;

  const root = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const dragging = useRef(false);
  const dragProps = useWindowDrag(dragging);
  useClickThrough({
    root, picture, dragging, src: view.kind === "cutout" ? view.image : null,
    width: scene.character.width, height: scene.character.height, rot: scene.characterTurn.rot, flip: scene.characterTurn.flip,
  });

  // 실제 창은 위젯보다 크다. 둘레의 여유 공간은 투명하고, 소품이나 캐릭터를 걸쳐 놓는 자리다.
  const canvas = canvasOf();
  useEffect(() => { desktop()?.setMiniSize(canvasOf()); }, []);
  useEffect(() => { desktop()?.setMiniPinned(mini.pinned); }, [mini.pinned]);

  return (
    <main ref={root} {...dragProps} style={{ ...(palette(settings.theme) as React.CSSProperties), width: canvas.width, height: canvas.height }}
      className="relative touch-none overflow-hidden text-ink select-none">
      {/* 위젯 자리. data-pass라서 빈 곳은 클릭이 뒤 창으로 넘어간다. */}
      <div data-pass className="absolute" style={{ left: canvas.margin, top: canvas.margin, width: scene.width, height: scene.height }}>
        <MiniStage data={data} mini={mini} view={view} date={today} problem={problem} pictureRef={picture} />
      </div>
    </main>
  );
}
