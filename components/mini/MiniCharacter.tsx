"use client";
import type { Ref } from "react";
import { turnStyle, type MiniScene } from "@/lib/mini";
import type { MiniSettings } from "@/lib/types";

interface Props {
  ref?: Ref<HTMLImageElement>;
  image: string | null;
  kind: MiniSettings["kind"];
  mini: MiniSettings;
  scene: MiniScene;
  /** 그림을 읽은 뒤 가로÷세로를 알려 준다 */
  onRatio: (ratio: number) => void;
}

/**
 * 작은 창의 그림 부분.
 * - 사진(photo): 창을 가득 채운 둥근 카드
 * - 배경 없는 그림(cutout): 그림만 보이고 나머지는 바탕화면이 비친다
 * - 그림이 없을 때: 아무것도 그리지 않는다. 캐릭터는 사용자가 그림을 넣었을 때만 나타난다.
 */
export default function MiniCharacter({ ref, image, kind, mini, scene, onRatio }: Props) {
  const { character: c, characterTurn: turn } = scene;
  // 판 앞으로 꺼낸 캐릭터는 판보다 위에 그린다
  const lift = turn.front ? "z-10" : "";
  const report = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (w && h) onRatio(w / h);
  };

  if (image && kind === "photo") {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 이 컴퓨터에 저장된 그림이라 최적화 서버를 쓰지 않는다
      <img ref={ref} src={image} alt="" draggable={false} onLoad={report}
        className="absolute inset-0 size-full object-cover"
        // 사진 카드의 모서리는 판의 모서리와 같은 둥글기를 쓴다. 판을 가장자리에 붙였을 때 모서리가 딱 겹치고 사진이 삐져나오지 않는다.
        style={{ objectPosition: `${mini.focusX}% ${mini.focusY}%`, borderRadius: mini.panel.radius }} />
    );
  }
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 위와 같음
      <img ref={ref} src={image} alt="" draggable={false} onLoad={report}
        className={`absolute drop-shadow-[0_6px_8px_rgba(0,0,0,0.25)] ${lift}`}
        style={{ left: c.left, top: c.top, width: c.width, height: c.height, transform: turnStyle(turn) }} />
    );
  }
  // 그림을 넣지 않았으면 캐릭터를 그리지 않는다. 작은 창의 캐릭터는 사용자가 직접 넣어서 만든다.
  return null;
}
