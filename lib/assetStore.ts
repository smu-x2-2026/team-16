"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { desktop } from "./desktop";

/** 화면을 다시 그리게 하는 번호. 홀수인 잠깐 동안 배경 그림을 비웠다가 다시 넣는다(브라우저는 한 번 실패한 그림을 저절로 다시 받지 않는다). */
let version = 0;
const listeners = new Set<() => void>();
const bump = () => { version++; listeners.forEach((l) => l()); };
export const useAssetVersion = () => useSyncExternalStore(
  (l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => version, () => 0);

/** 스타일 파일을 한 번 더 넣는다. 그래야 실패했던 글꼴과 배경을 브라우저가 다시 받는다. */
async function refreshStyles() {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]:not([data-again])')];
  document.querySelectorAll('link[data-again]').forEach((n) => n.remove());
  await Promise.all(links.map((link) => new Promise<void>((done) => {
    const again = link.cloneNode() as HTMLLinkElement;
    again.dataset.again = "";
    again.removeAttribute("data-precedence");
    again.onload = again.onerror = () => done();
    document.head.append(again);
  })));
  bump();
  requestAnimationFrame(() => requestAnimationFrame(bump));
}

const reachable = async (url: string) => {
  try { return (await fetch(url)).ok; } catch { return false; }
};

export type AssetStatus = "ok" | "loading" | "failed";

/**
 * 테마의 그림과 글꼴을 받았는지 지켜본다. 못 받았으면 "failed"가 되고, 다시 하기를 누르거나 인터넷이 돌아오면 한 번 더 받는다.
 * 금방 끝나면 "불러오는 중"이 깜빡이지 않게 0.3초가 지난 뒤에만 "loading"을 알린다.
 */
export function useAssets(files: string[]): { status: AssetStatus; retry: () => void } {
  const key = files.join("|");
  const [state, setState] = useState<{ key: string; status: AssetStatus }>({ key: "", status: "ok" });
  const [turn, setTurn] = useState(0);
  const failed = state.key === key && state.status === "failed";

  useEffect(() => {
    // 앱(설치 파일)은 파일을 모두 갖고 있다
    if (!key || desktop()) return;
    let alive = true;
    const say = (status: AssetStatus) => { if (alive) setState({ key, status }); };
    const slow = setTimeout(() => say("loading"), turn ? 0 : 300);
    void Promise.all(key.split("|").map(reachable)).then(async (all) => {
      clearTimeout(slow);
      if (!alive) return;
      const ok = all.every(Boolean);
      if (ok && turn) await refreshStyles();
      say(ok ? "ok" : "failed");
    });
    return () => { alive = false; clearTimeout(slow); };
  }, [key, turn]);

  useEffect(() => {
    if (!failed) return;
    const again = () => setTurn((t) => t + 1);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [failed]);

  return { status: state.key === key ? state.status : "ok", retry: () => setTurn((t) => t + 1) };
}
