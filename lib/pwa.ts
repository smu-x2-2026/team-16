"use client";
import { useSyncExternalStore } from "react";
import { allSkinAssets } from "./assets";
import type {} from "./desktop";

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
interface PipApi { requestWindow: (o: { width: number; height: number }) => Promise<Window> }
declare global { interface Window { documentPictureInPicture?: PipApi } }

let waiting: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** public/sw.js가 쓰는 보관함의 이름과 같아야 한다 */
const CACHE = "deskmate-v1";
/** 모든 테마의 그림과 기본 글꼴(3MB 남짓)을 미리 보관한다. 못 받은 것은 다음에 열 때 다시 받는다. */
async function keepAssets() {
  const cache = await caches.open(CACHE);
  for (const file of allSkinAssets()) {
    if (!(await cache.match(file))) await cache.add(file).catch(() => {});
  }
}

/** 인터넷이 없어도 열리게 준비하고, 설치 단추를 쓸 수 있는지 기다린다 */
export function startPwa(): () => void {
  // 앱(설치 파일)은 화면 파일을 이미 갖고 있어서 보관함이 필요 없다
  if (window.deskmateApp) return () => {};
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(keepAssets)
      .catch(() => { /* 오프라인 준비만 안 될 뿐 앱은 그대로 쓸 수 있다 */ });
  }
  // 고치는 중(npm run dev)에는 보관해 둔 예전 화면이 섞이지 않게 비운다. 할 일과 메모는 여기 없어서 지워지지 않는다.
  if (process.env.NODE_ENV === "development" && "serviceWorker" in navigator) {
    void navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => void r.unregister()));
    void caches.keys().then((keys) => keys.filter((k) => k.startsWith("deskmate-")).forEach((k) => void caches.delete(k)));
  }
  const onReady = (e: Event) => { e.preventDefault(); waiting = e as InstallEvent; emit(); };
  const onDone = () => { installed = true; waiting = null; emit(); };
  window.addEventListener("beforeinstallprompt", onReady);
  window.addEventListener("appinstalled", onDone);
  return () => {
    window.removeEventListener("beforeinstallprompt", onReady);
    window.removeEventListener("appinstalled", onDone);
  };
}
export async function install() {
  const e = waiting;
  if (!e) return;
  waiting = null;
  await e.prompt();
  emit();
}
export function useInstall(): "installed" | "ready" | "manual" {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => (installed || matchMedia("(display-mode: standalone)").matches ? "installed" : waiting ? "ready" : "manual"),
    () => "manual",
  );
}

/** 항상 위에 떠 있는 작은 창 (Windows의 Chrome, Edge) */
let miniWin: Window | null = null;
/** 브라우저의 작은 창을 닫는다(작은 창의 닫기 단추) */
export const closeWebMini = () => { miniWin?.close(); miniWin = null; };
/** 큰 화면으로 돌아간다(작은 창의 "큰 화면 열기" 단추). 브라우저가 허락하면 큰 화면 창이 앞으로 온다. */
export const focusMain = () => { window.focus(); };

export async function openMini(size: { width: number; height: number }, onClose: () => void): Promise<HTMLElement | null> {
  const api = window.documentPictureInPicture;
  if (!api) return null;
  const win = await api.requestWindow(size);
  miniWin = win;
  win.document.body.style.margin = "0";
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => win.document.head.append(n.cloneNode(true)));
  win.document.documentElement.lang = "ko";
  win.document.title = "데스크메이트";
  win.addEventListener("pagehide", () => { if (miniWin === win) miniWin = null; onClose(); });
  return win.document.body;
}
