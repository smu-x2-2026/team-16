"use client";
import type { AppData } from "@/lib/types";

/** 작은 창의 메모: 읽기만. 오늘 날짜에 적은 메모를 먼저, 그다음 자유 메모를 보여 준다. 쓰기와 고치기는 큰 화면에서 한다. */
export default function MiniMemo({ data, date }: { data: AppData; date: string }) {
  const written = data.memos.filter((m) => m.text.trim() && (m.date === date || m.date === null));
  const list = [...written.filter((m) => m.date === date), ...written.filter((m) => m.date === null)];

  return (
    <div className="flex h-full flex-col gap-1">
      <p className="text-xs text-muted">{list.length ? `메모 ${list.length}개` : "메모"}</p>
      <ul className="rows -mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 py-0.5">
        {!list.length && <li className="empty py-2!">적어 둔 메모가 없어요.<br />큰 화면에서 쓸 수 있어요.</li>}
        {list.map((m) => (
          <li key={m.id} className="row shrink-0 rounded-[10px] border border-line bg-surface px-2 py-1.5 text-sm">
            {m.date && <span className="mr-1.5 rounded-md bg-soft px-1.5 py-0.5 text-xs font-bold text-accent-ink">오늘</span>}
            <span className="break-words whitespace-pre-wrap">{m.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
