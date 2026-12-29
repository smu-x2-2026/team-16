import type { Metadata } from "next";
import MiniApp from "@/components/mini/MiniApp";

export const metadata: Metadata = { title: "데스크메이트 작은 창" };

/** 앱(설치 파일)의 작은 창에 들어가는 화면. 창 자체는 desktop/main.cjs가 만든다. */
export default function MiniPage() {
  return <MiniApp />;
}
