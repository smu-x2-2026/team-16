import { toMinutes } from "./date";
import type { ScheduleItem } from "./types";

export interface Block { item: ScheduleItem; startMin: number; endMin: number; lane: number; lanes: number }

/** 겹치는 일정은 겹친 개수만큼 칸을 나눠 나란히 놓는다 */
export function layoutBlocks(items: ScheduleItem[], minMinutes: number): Block[] {
  const blocks: Block[] = items
    .filter((i) => i.start)
    .map((item) => {
      const startMin = toMinutes(item.start!);
      const endMin = item.end ? toMinutes(item.end) : startMin + 60;
      return { item, startMin, endMin: Math.max(endMin, startMin + minMinutes), lane: 0, lanes: 1 };
    })
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  let group: Block[] = [];
  let groupEnd = -1;
  const close = () => {
    const lanes = Math.max(0, ...group.map((b) => b.lane)) + 1;
    group.forEach((b) => { b.lanes = lanes; });
    group = [];
  };
  for (const b of blocks) {
    if (b.startMin >= groupEnd) { close(); groupEnd = -1; }
    const busy = new Set(group.filter((g) => g.endMin > b.startMin).map((g) => g.lane));
    while (busy.has(b.lane)) b.lane += 1;
    group.push(b);
    groupEnd = Math.max(groupEnd, b.endMin);
  }
  close();
  return blocks;
}

/** 기본 시간(8~22시) 밖의 일정이 있으면 시간표를 그만큼 넓힌다 */
export function hourRange(blocks: Block[], startHour: number, endHour: number): [number, number] {
  return [
    Math.min(startHour, ...blocks.map((b) => Math.floor(b.startMin / 60))),
    Math.min(24, Math.max(endHour, ...blocks.map((b) => Math.ceil(b.endMin / 60)))),
  ];
}
