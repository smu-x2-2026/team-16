"use client";
import { useState } from "react";
import { miniScene } from "@/lib/mini";
import type { MiniSettings } from "@/lib/types";

/**
 * 작은 창에 놓일 것들의 자리를 구한다. 진짜 작은 창(MiniApp)과 꾸미기 미리 보기(MiniEditor)가 함께 쓴다.
 * 작은 창의 그림은 큰 화면의 그림과 따로라서 mini.image만 본다.
 * @param mini 보여 줄 설정. 꾸미는 중에는 아직 저장하지 않은 값이 들어온다.
 */
export function useMiniScene(mini: MiniSettings) {
  const image = mini.image;
  const kind: MiniSettings["kind"] = image ? mini.kind : "cutout";
  const [measured, setMeasured] = useState<{ src: string; value: number } | null>(null);
  // 그림이 없으면 캐릭터를 그리지 않는다. 자리 계산에는 임시로 1을 쓴다(말풍선 꼬리가 향할 곳을 정하는 데만 쓰인다).
  const ratio = image && measured?.src === image ? measured.value : 1;
  const scene = miniScene(mini, { hasImage: !!image, kind, ratio });
  /** 그림을 읽은 뒤 가로÷세로를 알려 준다 */
  const onRatio = (value: number) => { if (image) setMeasured({ src: image, value }); };
  return { scene, image, kind, ratio, onRatio };
}
export type MiniView = ReturnType<typeof useMiniScene>;
