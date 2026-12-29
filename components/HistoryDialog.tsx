"use client";
import { useEffect, useRef, useState } from "react";
import { formatDate, toKey } from "@/lib/date";
import { HISTORY, KIND_NAMES } from "@/lib/history";
import { update } from "@/lib/store";
import type { AppData } from "@/lib/types";
import Icon from "./Icon";

/** 지난 기록 보기: 지우거나 정리한 것의 목록. 하나씩 또는 한꺼번에 지울 수 있다. */
export default function HistoryDialog({ data, onClose }: { data: AppData; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const list = data.history;
  const day = (at: number) => formatDate(toKey(new Date(at)));

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="history-title"
      className="solid m-auto w-[min(520px,calc(100vw-24px))] rounded-[20px] border-2 border-line bg-surface p-5 text-sm leading-relaxed text-ink backdrop:bg-black/40">
      <div className="flex max-h-[calc(100dvh-90px)] flex-col gap-3">
        <div className="flex items-center">
          <h2 id="history-title" className="mr-auto text-lg font-bold">지난 기록</h2>
          <button className="btn" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        <p className="text-muted">지우거나 정리한 것이 여기에 남아요. 최근 {HISTORY.max}개까지 이 브라우저에만 저장돼요.</p>
        <ul className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
          {!list.length && <li className="empty">아직 지난 기록이 없어요.</li>}
          {list.map((p) => (
            <li key={p.id} className="flex items-start gap-2 rounded-xl border border-line py-1.5 pr-1 pl-3">
              <div className="min-w-0 flex-1">
                <p className="max-h-32 overflow-y-auto whitespace-pre-wrap">{p.text}</p>
                <p className="text-xs text-muted">
                  {KIND_NAMES[p.kind]}{p.done && ", 끝냄"}{p.date && ` (${formatDate(p.date)})`}, {day(p.at)}에 지움
                </p>
              </div>
              <button className="icon-btn" aria-label={`${p.text.slice(0, 30)} 기록 지우기`} title="지우기"
                onClick={() => update((d) => ({ ...d, history: d.history.filter((x) => x.id !== p.id) }))}><Icon name="trash" size={16} /></button>
            </li>
          ))}
        </ul>
        {list.length > 0 && (asking ? (
          <div role="alert" className="flex flex-wrap items-center gap-1.5 rounded-xl bg-soft p-3">
            <b className="mr-auto">기록 {list.length}개를 모두 지울까요? 되돌릴 수 없어요.</b>
            <button className="btn" onClick={() => setAsking(false)}>그만두기</button>
            <button className="btn btn-main" onClick={() => { update((d) => ({ ...d, history: [] })); setAsking(false); }}>모두 지우기</button>
          </div>
        ) : <button className="btn self-end" onClick={() => setAsking(true)}>모두 지우기</button>)}
      </div>
    </dialog>
  );
}
