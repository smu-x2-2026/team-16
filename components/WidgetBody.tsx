"use client";
import type { AppData, WidgetId } from "@/lib/types";
import CalcWidget from "./CalcWidget";
import CalendarWidget from "./CalendarWidget";
import DdayWidget from "./DdayWidget";
import MemoWidget from "./MemoWidget";
import ScheduleWidget from "./ScheduleWidget";
import TodoWidget from "./TodoWidget";

export default function WidgetBody({ id, data, date }: { id: WidgetId; data: AppData; date: string }) {
  switch (id) {
    case "todo": return <TodoWidget data={data} date={date} />;
    case "schedule": return <ScheduleWidget data={data} date={date} />;
    case "memo": return <MemoWidget data={data} date={date} />;
    case "calendar": return <CalendarWidget data={data} date={date} />;
    case "dday": return <DdayWidget data={data} />;
    case "calc": return <CalcWidget />;
  }
}
