"use client";
/**
 * 사용자가 넣은 글꼴 파일을 보관하고 화면에 입힌다.
 * 글꼴 파일은 수 MB라서 기록(localStorage, 보통 5MB)에 넣지 못한다. 그래서 용량이 넉넉한 다른 보관함(IndexedDB)에 따로 둔다.
 * 큰 화면과 작은 창이 같은 보관함을 쓰므로 한쪽에서 넣으면 다른 쪽에서도 보인다.
 * 백업 파일과 모양 파일에는 글꼴이 들어가지 않는다(이름표만 들어간다).
 */
import { useEffect, useState } from "react";
import config from "@/data/mini.json";
import skins from "@/data/skins.json";
import type { FontChoice, Skin } from "./types";

const DB = "deskmate-files";
const STORE = "fonts";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/** 화면에서 이 글꼴을 부르는 이름 */
export const familyOf = (id: string) => `deskmate-font-${id}`;

/**
 * 글꼴 파일을 확인하고 보관한다. 글꼴이 아니거나 너무 크면 한국어 이유와 함께 실패한다.
 * @returns 설정에 적어 둘 이름표
 */
export async function saveFont(file: File): Promise<{ id: string; name: string }> {
  if (file.size > config.text.fontMaxBytes) throw new Error(`글꼴 파일이 너무 커요. ${Math.round(config.text.fontMaxBytes / 1e6)}MB보다 작은 파일을 넣어 주세요.`);
  const data = await file.arrayBuffer();
  const id = crypto.randomUUID();
  try {
    await new FontFace(familyOf(id), data.slice(0)).load();
  } catch {
    throw new Error("글꼴 파일을 읽지 못했어요. ttf, otf, woff, woff2 파일인지 확인해 주세요.");
  }
  await run("readwrite", (s) => s.put(data, id));
  return { id, name: file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "내 글꼴" };
}

export const deleteFont = (id: string) => run("readwrite", (s) => s.delete(id)).catch(() => undefined);

/** 분위기에 정해 둔 기본 글꼴의 CSS 이름. 정해 둔 글꼴이 없는 분위기(기본)는 null이라 화면의 기본 글꼴로 보인다. */
export function skinFontStack(skin: Skin | undefined): string | null {
  const id = (skins.skins.find((s) => s.id === skin) as { font?: string } | undefined)?.font;
  return config.fonts.find((f) => f.id === id)?.stack || null;
}

/**
 * 고른 글꼴의 CSS 이름을 돌려준다. 글꼴을 "분위기에 맞춤"으로 두면 지금 분위기의 기본 글꼴을 돌려준다. 사용자가 넣은 글꼴이면 보관함에서 꺼내 화면에 입힌다.
 * 글꼴을 찾지 못하면(다른 컴퓨터에서 온 모양 등) 기본 글꼴로 보인다.
 */
export function useFontFamily(text: FontChoice, skin?: Skin): string | null {
  const id = text.font === "custom" ? text.custom?.id ?? null : null;
  const [ready, setReady] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let face: FontFace | null = null;
    let alive = true;
    void (async () => {
      try {
        const data = await run<ArrayBuffer | undefined>("readonly", (s) => s.get(id));
        if (!data || !alive) return;
        face = await new FontFace(familyOf(id), data).load();
        if (!alive) return;
        document.fonts.add(face);
        setReady(id);
      } catch { /* 못 읽으면 기본 글꼴로 둔다 */ }
    })();
    return () => {
      alive = false;
      if (face) document.fonts.delete(face);
    };
  }, [id]);

  if (id) return ready === id ? `'${familyOf(id)}', var(--font-sans)` : null;
  return config.fonts.find((f) => f.id === text.font)?.stack || skinFontStack(skin);
}
