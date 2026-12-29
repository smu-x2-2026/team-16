"use client";
/**
 * 앱(설치 파일)으로 열렸을 때만 쓸 수 있는 기능의 창구.
 * 실제 동작은 desktop/main.cjs에 있고, desktop/preload.cjs가 window.deskmateApp으로 이어 준다.
 * 브라우저로 열면 desktop()이 null이라 화면 코드는 그대로 웹에서도 돈다.
 */
export interface DesktopApi {
  platform: string;
  /** 큰 화면을 내리고 작은 창을 연다 */
  /** margin: 창 둘레의 투명한 여유 공간. 창을 화면 가장자리에 놓을 때 이만큼은 화면 밖으로 나가도 된다. */
  openMini: (o: { width: number; height: number; margin: number; pinned: boolean }) => void;
  /** 작은 창을 닫고 큰 화면을 다시 보여 준다 */
  closeMini: () => void;
  /** 작은 창은 그대로 두고 큰 화면을 앞으로 꺼낸다 */
  showMain: () => void;
  setMiniSize: (o: { width: number; height: number; margin: number }) => void;
  setMiniPinned: (pinned: boolean) => void;
  /** true면 마우스 클릭이 작은 창을 지나 뒤 창으로 간다 */
  setMiniIgnoreMouse: (ignore: boolean) => void;
  dragMini: (phase: "start" | "move" | "end") => void;
}

declare global { interface Window { deskmateApp?: DesktopApi } }

export const desktop = (): DesktopApi | null => (typeof window === "undefined" ? null : window.deskmateApp ?? null);
