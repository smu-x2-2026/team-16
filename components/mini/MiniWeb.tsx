"use client";
import { palette } from "@/lib/color";
import { toKey } from "@/lib/date";
import { canvasOf } from "@/lib/mini";
import { useNow } from "@/lib/store";
import type { AppData } from "@/lib/types";
import MiniStage from "./MiniStage";
import { useMiniScene } from "./useMiniScene";

/**
 * 브라우저에서 여는 작은 창(항상 위에 뜨는 브라우저 창 안에 그린다).
 * 앱의 작은 창(MiniApp)과 같은 MiniStage를 그리므로 꾸민 판, 분위기, 소품, 칸 고르기, 체크가 똑같다.
 * 다른 점은 두 가지뿐이다: 브라우저는 창을 투명하게 할 수 없어 바탕에 연한 색을 깔고, 창 위쪽에 브라우저의 줄이 보인다.
 */
export default function MiniWeb({ data, problem }: { data: AppData; problem: string | null }) {
  const { settings } = data;
  const { mini } = settings;
  const today = toKey(useNow());
  const view = useMiniScene(mini);
  const { scene } = view;
  // 앱과 같은 크기의 자리(위젯 + 둘레의 여유 공간)를 잡는다. 판 밖에 걸친 소품과 캐릭터도 그대로 보인다.
  const canvas = canvasOf();
  return (
    <div style={palette(settings.theme) as React.CSSProperties} className="grid min-h-dvh place-items-center overflow-hidden bg-[color-mix(in_srgb,var(--bg)_55%,var(--soft))] text-ink select-none">
      <main className="relative shrink-0" style={{ width: canvas.width, height: canvas.height }}>
        <div className="absolute" style={{ left: canvas.margin, top: canvas.margin, width: scene.width, height: scene.height }}>
          <MiniStage data={data} mini={mini} view={view} date={today} problem={problem} />
        </div>
      </main>
    </div>
  );
}
