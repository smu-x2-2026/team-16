"use client";
import { useState } from "react";
import { WIDGETS } from "@/lib/layout";
import type { AppData, WidgetId } from "@/lib/types";
import Icon from "./Icon";
import WidgetBody from "./WidgetBody";

/** 좁은 창에서는 칸을 하나씩 탭으로 보여 준다 */
export default function TabView({ data, date }: { data: AppData; date: string }) {
  const [picked, setPicked] = useState<WidgetId>("todo");
  const ids = (Object.keys(WIDGETS) as WidgetId[]).filter((id) => !data.settings.hidden.includes(id));
  if (!ids.length) return <p className="empty">보이는 칸이 없어요. ‘꾸미기’에서 켜 주세요.</p>;
  const tab = ids.includes(picked) ? picked : ids[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-[20px] border-2 border-line bg-surface">
      <nav aria-label="칸 고르기" className="flex shrink-0 border-b border-line p-1">
        {ids.map((id) => (
          <button key={id} aria-current={id === tab ? "page" : undefined} onClick={() => setPicked(id)}
            className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-xl text-xs ${id === tab ? "bg-soft font-bold text-accent-ink" : "text-muted"}`}>
            <Icon name={id} size={16} />{WIDGETS[id].name}
          </button>
        ))}
      </nav>
      <section aria-label={WIDGETS[tab].name} className="min-h-0 flex-1 p-2.5"><WidgetBody id={tab} data={data} date={date} /></section>
    </div>
  );
}
