"use client";
import { useSyncExternalStore } from "react";
import { toKey } from "./date";
import { demoData, demoMode, type DemoMode } from "./demo";
import { keepPast } from "./history";
import { loadLocal, newId, saveLocal, STORAGE_KEY } from "./storage";
import type { AppData } from "./types";

export interface Snapshot {
  data: AppData;
  /** null이면 "오늘"을 따라간다. 자정이 지나면 저절로 다음 날이 된다. */
  picked: string | null;
  toast: { id: number; message: string; undo: AppData | null } | null;
  problem: string | null;
}

let snap: Snapshot | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** 예시 데이터로 체험하는 중인지(주소에 ?demo=1). 체험 중에는 저장소를 읽지도 쓰지도 않는다. */
export const demoNow = (): DemoMode => (typeof location === "undefined" ? null : demoMode(location.search));

function get(): Snapshot {
  if (!snap) {
    snap = demoNow()
      ? { data: demoData(toKey(new Date())), problem: null, picked: null, toast: null }
      : { ...loadLocal(), picked: null, toast: null };
  }
  return snap;
}
function set(patch: Partial<Snapshot>) {
  snap = { ...get(), ...patch };
  emit();
}
function subscribe(l: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}
/** 다른 창에서 바꾼 내용을 이 창에도 보여 준다 */
function onStorage(e: StorageEvent) {
  if (demoNow()) return;
  if (e.key === STORAGE_KEY && e.newValue) set({ data: loadLocal().data, toast: null });
}

let toastSeq = 0;
/** 저장 공간이 모자라는 등으로 저장이 안 됐을 때. 화면에는 "다시 하기"를 함께 보여 준다. */
export const SAVE_FAILED = "저장하지 못했어요. 저장 공간이 부족할 수 있어요. 긴 메모나 그림을 줄이고 다시 해 보세요. 창을 닫으면 방금 적은 것이 사라져요.";
/** 지금 화면에 있는 내용을 한 번 더 저장한다 */
export function retrySave() {
  const ok = saveLocal(get().data);
  set({ problem: ok ? null : SAVE_FAILED, toast: { id: ++toastSeq, message: ok ? "저장했어요" : "아직 저장하지 못했어요", undo: null } });
}

export function update(change: (d: AppData) => AppData, undoMessage?: string) {
  const before = get().data;
  const data = change(before);
  if (data === before) return;
  // 체험 중에 바꾼 것은 화면에만 둔다. 쓰던 사람의 내용을 덮어쓰지 않으려는 것이다.
  const ok = demoNow() ? true : saveLocal(data);
  set({
    data,
    toast: undoMessage ? { id: ++toastSeq, message: undoMessage, undo: before } : null,
    problem: ok ? null : SAVE_FAILED,
  });
}
/** 지우거나 정리할 때 쓴다. update와 같지만, 사라지는 것을 지난 기록에 남긴다. 되돌리면 그 기록도 함께 사라진다. */
export const discard = (change: (d: AppData) => AppData, undoMessage: string) =>
  update((d) => keepPast(d, change(d), Date.now(), newId), undoMessage);
export function undo() {
  const back = get().toast?.undo;
  if (back) update(() => back);
}
export const notify = (message: string) => set({ toast: { id: ++toastSeq, message, undo: null } });
export const closeToast = (id: number) => { if (get().toast?.id === id) set({ toast: null }); };
export const pickDate = (key: string | null) => set({ picked: key === toKey(new Date()) ? null : key });

export const useStore = () => useSyncExternalStore(subscribe, get, () => null);

/* ---------- 지금 시각(분 단위) ---------- */
function subscribeClock(l: () => void) {
  const t = setInterval(l, 5000);
  document.addEventListener("visibilitychange", l);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", l); };
}
export function useNow(): Date {
  const min = useSyncExternalStore(subscribeClock, () => Math.floor(Date.now() / 60000), () => 0);
  return new Date(min * 60000);
}

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (l) => { const m = matchMedia(query); m.addEventListener("change", l); return () => m.removeEventListener("change", l); },
    () => matchMedia(query).matches,
    () => false,
  );
}
