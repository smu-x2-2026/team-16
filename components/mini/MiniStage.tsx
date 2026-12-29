"use client";
import { useState, type Ref } from "react";
import { bubbleTail, turnStyle } from "@/lib/mini";
import type { AppData, MiniSettings, MiniTab } from "@/lib/types";
import MiniCharacter from "./MiniCharacter";
import MiniPanel from "./MiniPanel";
import type { MiniView } from "./useMiniScene";

interface Props {
  data: AppData;
  /** 보여 줄 작은 창 설정. 꾸미는 중에는 아직 저장하지 않은 값 */
  mini: MiniSettings;
  view: MiniView;
  date: string;
  problem?: string | null;
  pictureRef?: Ref<HTMLImageElement>;
}

/**
 * 작은 창에 보이는 것 전부. 위젯의 왼쪽 위를 0,0으로 놓고 그린다(위젯 밖에 걸친 것은 음수 자리에 놓인다).
 * 뒤에서부터: 캐릭터 → 판 뒤 소품 → 판 → (판 앞으로 꺼낸 캐릭터) → 판 앞 소품 → 창 단추와 칸 고르기.
 * 단추는 늘 맨 위라서 소품을 어디에 놓아도 가려지지 않는다.
 * 소품은 장식이라 마우스를 받지 않는다(그 자리를 누르면 아래에 있는 것이 눌린다).
 */
export default function MiniStage({ data, mini, view, date, problem = null, pictureRef }: Props) {
  const { scene } = view;
  const [chosen, setChosen] = useState<MiniTab>(mini.tabs[0]);
  const tab = mini.tabs.includes(chosen) ? chosen : mini.tabs[0];

  const stickers = (front: boolean) => scene.stickers.filter((s) => s.front === front).map((s) => (
    // eslint-disable-next-line @next/next/no-img-element -- 이 컴퓨터에 저장된 그림이라 최적화 서버를 쓰지 않는다
    <img key={s.id} src={s.image} alt="" draggable={false} style={{ ...s.box, transform: turnStyle(s) }}
      className={`pointer-events-none absolute drop-shadow-[0_3px_4px_rgba(0,0,0,0.2)] ${front ? "z-20" : ""}`} />
  ));
  const character = <MiniCharacter ref={pictureRef} image={view.image} kind={view.kind} mini={mini} scene={scene} onRatio={view.onRatio} />;
  const panel = { data, mini, date, box: scene.panel, tab };

  return (
    <>
      {!scene.characterTurn.front && character}
      {stickers(false)}
      <MiniPanel {...panel} layer="body" problem={problem} tail={bubbleTail(scene.panel, scene.character, mini.panel.radius)} />
      {scene.characterTurn.front && character}
      {stickers(true)}
      <MiniPanel {...panel} layer="controls" onTab={setChosen} />
    </>
  );
}
