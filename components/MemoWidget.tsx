"use client";
import { useRef, useState } from "react";
import { formatDate } from "@/lib/date";
import { newId } from "@/lib/storage";
import { update } from "@/lib/store";
import type { AppData } from "@/lib/types";
import Icon from "./Icon";

export default function MemoWidget({ data, date }: { data: AppData; date: string }) {
  const [daily, setDaily] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const list = data.memos.filter((m) => (daily ? m.date === date : m.date === null));
  const count = list.reduce((n, m) => n + m.text.length, 0);

  const add = () => {
    // 빈 메모가 이미 있으면 또 만들지 않고 그 메모로 데려간다
    const empty = list.findIndex((m) => !m.text.trim());
    if (empty >= 0) {
      box.current?.querySelectorAll("textarea")[empty]?.focus();
      return setHint("빈 메모가 있어요. 여기에 먼저 적어 주세요.");
    }
    const id = newId();
    update((d) => ({ ...d, memos: [{ id, text: "", date: daily ? date : null, updatedAt: Date.now() }, ...d.memos] }));
    setFocusId(id);
  };
  const edit = (id: string, text: string) => {
    setHint("");
    update((d) => ({ ...d, memos: d.memos.map((m) => (m.id === id ? { ...m, text, updatedAt: Date.now() } : m)) }));
  };

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button className={`btn ${daily ? "" : "btn-on"}`} aria-pressed={!daily} onClick={() => { setDaily(false); setHint(""); }}>자유</button>
        <button className={`btn ${daily ? "btn-on" : ""}`} aria-pressed={daily} onClick={() => { setDaily(true); setHint(""); }}>날짜별</button>
        <button className="btn ml-auto" onClick={add}><Icon name="plus" size={14} />메모</button>
      </div>
      {hint && <p role="alert" className="text-[13px] font-bold text-danger">{hint}</p>}
      <div ref={box} className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-1 py-0.5">
        {!list.length && (
          <p className="empty">{daily ? `${formatDate(date)}에 적은 메모가 없어요.` : "떠오른 생각을 적어 두세요."}<br />&lsquo;메모&rsquo; 단추로 새로 만들어요.</p>
        )}
        {list.map((m) => (
          <div key={m.id} className="note relative shrink-0 rounded-xl border border-line bg-soft focus-within:border-accent-ink">
            <textarea aria-label="메모" autoFocus={m.id === focusId} value={m.text} placeholder="여기에 적어요"
              onChange={(e) => edit(m.id, e.target.value)}
              className={`block field-sizing-content max-h-72 min-h-[84px] w-full resize-none rounded-xl py-1 pr-9 pl-3 text-sm leading-6 outline-none ${data.settings.lined ? "lined" : ""}`} />
            <button className="icon-btn absolute top-0.5 right-0.5" aria-label="메모 지우기" title="지우기"
              onClick={() => { update((d) => ({ ...d, memos: d.memos.filter((x) => x.id !== m.id) }), "메모를 지웠어요"); setHint(""); }}><Icon name="trash" size={16} /></button>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between text-[13px] text-muted">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="size-4 accent-(--accent-ink)" checked={data.settings.lined}
            onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, lined: e.target.checked } }))} />
          줄노트
        </label>
        <span>{count}자</span>
      </div>
    </div>
  );
}
