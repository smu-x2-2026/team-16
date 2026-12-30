import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { addDays, diffDays, formatDday, goalText, isDateKey, monthCells } from "@/lib/date";
import { clearDone, postpone, removeTodo, todosOn, toggleTodo } from "@/lib/planner";
import { hourRange, layoutBlocks } from "@/lib/timeline";
import { collides, defaultLayout, GRID, moveTo, nudge, readingOrder, resizeTo, shiftOrder, swapSlots, tidy } from "@/lib/layout";
import { backgroundCss, BIG, clampSticker, dayStatus, hasRoom, inGrid, restyle, shapeOf, shiftSide, sideIds, styleOf, unstyle } from "@/lib/big";
import { contrast, fixText, isReadable, palette } from "@/lib/color";
import { CALC_ERROR, EMPTY_CALC, press, type CalcKey } from "@/lib/calculator";
import { allSkinAssets, assetsOf } from "@/lib/assets";
import { HISTORY, keepPast } from "@/lib/history";
import { checkDay, checkLength, checkText, checkTimes } from "@/lib/check";
import { designOf, fontsInUse, emptyBig, emptyData, firstLook, freshLook, exportDesignText, exportLookText, exportText, lookOf, parseBackup, parseDesign, parseLook, THEMES, readSkin } from "@/lib/storage";
import { bubblePath, bubbleTail, canvasOf, clampPanel, clampPlace, fitWithin, isSolidAt, looksCutout, MINI, miniLayout, miniScene, panelFromBox, panelToBox, sizeOf, snapPanel, tidyAngle, toBox, toPlace, turnStyle, untwist } from "@/lib/mini";
import { demoData, demoMode } from "@/lib/demo";
import { glassMark, glassVars, SKINS, skinSub, skinCharacter, skinTheme, switchSkin, resetSkin } from "@/lib/skin";
import type { Settings as SettingsT, Skin as SkinT } from "@/lib/types";
/** 분위기를 바꾼 뒤의 설정 전체(깊은 복사본이라 고쳐 써도 원래 것이 바뀌지 않는다) */
const pickSkin = (s: SettingsT, id: SkinT): SettingsT => structuredClone({ ...s, ...switchSkin(s, id) });
import { skinFontStack } from "@/lib/fontStore";
import { PLANETS, planetOf } from "@/lib/planet";
import type { RepeatRule, ScheduleItem } from "@/lib/types";

const rule = (p: Partial<RepeatRule> = {}): RepeatRule => ({
  id: "r", text: "예시 반복", repeat: "daily", startDate: "2026-12-28", endDate: null, doneDates: [], skipDates: [], ...p,
});
const ids = () => { let n = 0; return () => `n${n++}`; };

describe("날짜", () => {
  it("해가 바뀌어도 맞다", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(formatDday(diffDays("2026-12-28", "2027-01-01"))).toBe("D-4");
    expect(formatDday(diffDays("2026-12-28", "2026-12-25"))).toBe("D+3");
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(monthCells(2026, 11).filter(Boolean)).toHaveLength(31);
    expect(monthCells(2026, 11).indexOf("2026-12-01")).toBe(2);
  });
  it("목표 시각", () => {
    expect(goalText("18:00", 17 * 60 + 15)).toBe("45분 남음");
    expect(goalText("18:00", 18 * 60)).toBe("목표 시각이 지났어요");
  });
});

describe("할 일", () => {
  const D = "2026-12-28";
  const N = "2026-12-29";
  it("매일 반복을 내일로 미뤄도 두 개가 되지 않는다", () => {
    const d = postpone({ todos: [{ id: "t", text: "예시", date: D, done: false }], rules: [rule()] }, ["t", "r"], D, ids());
    expect(todosOn(d, D).map((t) => t.id)).toEqual(["r"]);
    expect(todosOn(d, N).map((t) => t.id)).toEqual(["r", "t"]);
  });
  it("매주 반복은 미루면 오늘은 사라지고 내일 하나만 생긴다", () => {
    const d = postpone({ todos: [], rules: [rule({ repeat: "weekly" })] }, ["r"], D, ids());
    expect(todosOn(d, D)).toHaveLength(0);
    expect(todosOn(d, N)).toHaveLength(1);
    expect(todosOn(d, "2027-01-04")).toHaveLength(1);
  });
  it("완료한 반복을 정리하면 그날 다시 나타나지 않는다", () => {
    const d = clearDone(toggleTodo({ todos: [], rules: [rule()] }, "r", D), D);
    expect(todosOn(d, D)).toHaveLength(0);
    expect(todosOn(d, N)[0].done).toBe(false);
  });
  it("앞으로 모두 지워도 지난 기록은 남는다", () => {
    const d = removeTodo({ todos: [], rules: [rule()] }, "r", N, "forward");
    expect(todosOn(d, D)).toHaveLength(1);
    expect(todosOn(d, N)).toHaveLength(0);
  });
});

describe("시간표", () => {
  const ev = (id: string, start: string, end: string): ScheduleItem => ({ id, title: id, date: "2026-12-28", start, end, place: "", done: false });
  it("세 개가 겹치면 세 칸으로 나눈다", () => {
    const b = layoutBlocks([ev("a", "10:00", "12:00"), ev("b", "10:15", "12:00"), ev("c", "10:30", "12:00"), ev("d", "13:00", "14:00")], 30);
    expect(b.map((x) => [x.lane, x.lanes])).toEqual([[0, 3], [1, 3], [2, 3], [0, 1]]);
  });
  it("이른 일정과 늦은 일정도 보인다", () => {
    expect(hourRange(layoutBlocks([ev("a", "06:30", "07:00"), ev("b", "23:00", "23:59")], 30), 8, 22)).toEqual([6, 24]);
    expect(hourRange([], 8, 22)).toEqual([8, 22]);
  });
});

describe("칸 배치", () => {
  const sane = (l: ReturnType<typeof defaultLayout>) => {
    for (const a of l) {
      expect(a.x >= 0 && a.x + a.w <= GRID.cols && a.y >= 0).toBe(true);
      for (const b of l) if (a.id !== b.id) expect(collides(a, b)).toBe(false);
    }
  };
  it("위아래로 자리를 바꾸고 다시 돌아온다", () => {
    // 처음 배치와 상관없이 확인하려고 배치를 직접 적는다: 왼쪽에 할 일과 메모가 위아래로, 오른쪽에 일정
    const start = tidy([
      { id: "todo", x: 0, y: 0, w: 6, h: 10 }, { id: "memo", x: 0, y: 10, w: 6, h: 5 }, { id: "schedule", x: 6, y: 0, w: 6, h: 10 },
    ]);
    const down = nudge(start, "todo", "down");
    const y = (l: typeof down, id: string) => l.find((i) => i.id === id)!.y;
    expect(y(down, "memo")).toBe(0);
    expect(y(down, "todo")).toBeGreaterThan(0);
    expect(y(nudge(down, "todo", "up"), "todo")).toBe(0);
    sane(down);
  });
  it("아무렇게나 500번 움직여도 겹치거나 밖으로 나가지 않는다", () => {
    let l = defaultLayout();
    let s = 7;
    const r = (n: number) => (s = (s * 16807) % 2147483647) % n;
    for (let i = 0; i < 500; i++) {
      const id = l[r(l.length)].id;
      const k = r(3);
      l = k === 0 ? moveTo(l, id, r(16) - 2, r(30) - 2) : k === 1 ? resizeTo(l, id, r(15), r(24)) : nudge(l, id, (["left", "right", "up", "down"] as const)[r(4)]);
      sane(l);
    }
  });
});

describe("색", () => {
  it("모든 기본 테마의 글자가 읽힌다", () => {
    for (const t of THEMES) {
      expect(isReadable(t), t.name).toBe(true);
      const p = palette(t);
      for (const g of ["--bg", "--surface", "--soft"] as const)
        for (const c of ["--ink", "--muted", "--accent-ink", "--danger"] as const)
          expect(contrast(p[c], p[g]), `${t.name} ${c} ${g}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p["--on-accent"], p["--accent"]), t.name).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p["--edge"], p["--surface"]), `${t.name} 테두리`).toBeGreaterThanOrEqual(3);
    }
  });
  it("안 보이는 조합을 찾아내고 고친다", () => {
    const bad = { accent: "#ffff00", bg: "#ffffff", text: "#eeeeee" };
    expect(isReadable(bad)).toBe(false);
    expect(isReadable({ ...bad, text: fixText(bad) })).toBe(true);
  });
});

describe("계산기", () => {
  const run = (keys: string) => keys.split(" ").reduce((s, k) => press(s, k as CalcKey), EMPTY_CALC).current;
  it("계산이 맞다", () => {
    expect(run("0 . 1 + 0 . 2 =")).toBe("0.3");
    // 곱하기·나누기를 먼저, 같은 순위끼리는 앞에서부터(12/29 사용자가 정한 정답)
    expect(run("2 + 3 * 4 =")).toBe("14");
    expect(run("1 0 - 4 / 2 =")).toBe("8");
    expect(run("2 + 3 * 4 - 6 / 2 =")).toBe("11");
    expect(run("8 / 2 * 4 =")).toBe("16");
    expect(run("9 - 3 - 2 =")).toBe("4");
    expect(run("5 0 %")).toBe("0.5");
  });
  it("0으로 나눈 뒤에도 이어서 쓸 수 있다", () => {
    expect(run("7 / 0 =")).toBe(CALC_ERROR);
    expect(run("2 + 5 / 0 =")).toBe(CALC_ERROR);
    expect(run("5 / 0 +")).toBe(CALC_ERROR);
    expect(run("7 / 0 = + 1 =")).toBe("1");
  });
  it("기호를 바꿔 누르거나 결과에 이어서 계산해도 맞다", () => {
    expect(run("2 + 3 + * 4 =")).toBe("14");
    expect(run("2 + 3 * 4 = + 1 =")).toBe("15");
    expect(run("2 + 3 +")).toBe("5");
    expect(run("2 + 3 *")).toBe("3");
    expect(run("2 + =")).toBe("4");
    expect(run("3 = 5")).toBe("35");
  });
});

describe("백업 파일", () => {
  it("내보낸 파일로 그대로 되돌린다", () => {
    const d = emptyData();
    d.todos = [{ id: "t", text: "예시", date: "2026-12-28", done: true }];
    d.rules = [rule()];
    d.memos = [{ id: "m", text: "예시 메모\n둘째 줄", date: null, updatedAt: 5 }];
    d.settings.theme = THEMES[3];
    expect(parseBackup(exportText(d))).toEqual(d);
  });
  it("엉뚱한 파일은 거절한다", () => {
    expect(() => parseBackup("안녕")).toThrow();
    expect(() => parseBackup('{"a":1}')).toThrow();
    expect(() => parseBackup("[]")).toThrow();
  });
  it("설치형 프로그램의 파일을 옮겨 온다", () => {
    const d = parseBackup(JSON.stringify({
      todos: { "2026-12-28": [
        { id: "a", text: "예시 하나", done: true },
        { id: "b", text: "예시 회의", done: false, startTime: "10:00", endTime: "11:00", location: "예시 장소" },
        { id: "r_x", ruleId: "r", text: "예시 반복", done: true, repeat: "daily" },
      ] },
      repeatRules: [{ id: "r", text: "예시 반복", repeat: "daily", weekday: 1, createdDate: "2026-12-27" }],
      freeMemo: "예시 자유", quickMemo: "예시 고정", dailyMemos: { "2026-12-28": "예시 날짜" },
      ddays: [{ id: "d1", title: "예시 날", date: "2026-12-25", pinned: true }],
      motto: "예시 다짐", settings: { targetTime: "17:30", noteStyle: "lined" },
    }));
    expect(todosOn(d, "2026-12-28").map((t) => [t.text, t.done])).toEqual([["예시 반복", true], ["예시 하나", true]]);
    expect(d.schedule[0]).toMatchObject({ title: "예시 회의", start: "10:00", end: "11:00", place: "예시 장소" });
    expect(d.memos.map((m) => m.date)).toEqual([null, null, "2026-12-28"]);
    expect(d.ddays).toHaveLength(1);
    expect(d.settings).toMatchObject({ motto: "예시 다짐", goalTime: "17:30", lined: true });
  });
});

describe("작은 창", () => {
  const win = sizeOf();
  const canvas = canvasOf();
  const img = "data:image/png;base64,AAAA";
  const flat = { rot: 0, flip: false };
  const insideWidget = (b: { left: number; top: number; width: number; height: number }) => {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.top).toBeGreaterThanOrEqual(0);
    expect(b.left + b.width).toBeLessThanOrEqual(win.width);
    expect(b.top + b.height).toBeLessThanOrEqual(win.height);
  };
  /** 실제 창(위젯 + 여유 공간) 안에 다 들어오는지 */
  const insideCanvas = (b: { left: number; top: number; width: number; height: number }) => {
    expect(b.left).toBeGreaterThanOrEqual(-canvas.margin);
    expect(b.top).toBeGreaterThanOrEqual(-canvas.margin);
    expect(b.left + b.width).toBeLessThanOrEqual(win.width + canvas.margin);
    expect(b.top + b.height).toBeLessThanOrEqual(win.height + canvas.margin);
  };

  it("위젯 크기는 한 가지이고, 실제 창은 둘레에 여유 공간을 붙인 크기다", () => {
    expect(win).toEqual({ width: MINI.size.width, height: MINI.size.height });
    expect(canvas).toEqual({ width: win.width + MINI.overhang * 2, height: win.height + MINI.overhang * 2, margin: MINI.overhang });
  });
  it("기본 자리에서 판은 위젯 안에, 캐릭터는 실제 창 안에 다 들어온다", () => {
    for (const kind of ["cutout", "photo"] as const) {
      for (const ratio of [0.2, 0.5, 0.68, 1, 2, 5, 0, Number.NaN]) {
        const { panel, character } = miniLayout(kind, ratio);
        insideWidget(panel);
        insideCanvas(character);
        expect(panel.width).toBeGreaterThanOrEqual(Math.floor(win.width * MINI.panel.minW));
        expect(panel.height).toBeGreaterThanOrEqual(Math.floor(win.height * MINI.panel.minH));
      }
    }
  });
  it("배경 없는 그림을 넣으면 처음에는 위젯 왼쪽 밖에 서서 판에 걸친다", () => {
    const { character, panel } = miniLayout("cutout", 300 / 440);
    expect(character.left).toBeLessThan(0);
    expect(character.left + character.width).toBeGreaterThanOrEqual(panel.left);
  });
  it("배경 없는 그림은 전체가 보이게 맞추고 바닥에 붙인다", () => {
    const area = panelToBox(MINI.defaultCharacter, win);
    for (const ratio of [0.4, 1, 3]) {
      const c = miniLayout("cutout", ratio).character;
      expect(c.width / c.height).toBeCloseTo(ratio, 0);
      expect(Math.abs(c.top + c.height - (area.top + area.height))).toBeLessThanOrEqual(1);
    }
  });
  it("사진은 위젯을 가득 채운다", () => {
    expect(miniLayout("photo", 1.5).character).toEqual({ left: 0, top: 0, width: win.width, height: win.height });
  });
  it("그림을 줄일 때 비율을 지키고, 작은 그림은 키우지 않는다", () => {
    expect(fitWithin(1600, 800, 800)).toEqual({ width: 800, height: 400 });
    expect(fitWithin(300, 200, 800)).toEqual({ width: 300, height: 200 });
  });
  it("투명한 점이 있어야 배경 없는 그림으로 본다", () => {
    expect(looksCutout(new Uint8Array(100).fill(255))).toBe(false);
    expect(looksCutout(Uint8Array.from({ length: 100 }, (_, i) => (i < 40 ? 0 : 255)))).toBe(true);
    expect(looksCutout([])).toBe(false);
  });
  it("그림의 투명한 곳과 그림 밖은 빈 곳으로 본다", () => {
    const alphas = Uint8Array.from([0, 255, 255, 10]);
    expect(isSolidAt(alphas, 2, 2, 0.4, 0.4)).toBe(false);
    expect(isSolidAt(alphas, 2, 2, 1.2, 0.2)).toBe(true);
    expect(isSolidAt(alphas, 2, 2, 1.9, 1.9)).toBe(false);
    expect(isSolidAt(alphas, 2, 2, -1, 0)).toBe(false);
    expect(isSolidAt(alphas, 2, 2, 2, 0)).toBe(false);
  });

  it("그림 자리는 위젯에 대한 비율로 저장한다", () => {
    const box = toBox({ x: 0.1, y: 0.2, w: 0.5 }, 2, { width: 200, height: 100 });
    expect(box).toEqual({ left: 20, top: 20, width: 100, height: 50 });
    expect(toPlace(box, { width: 200, height: 100 })).toEqual({ x: 0.1, y: 0.2, w: 0.5 });
  });
  it("그림은 위젯 밖 여유 공간까지 걸칠 수 있지만, 가운데는 늘 실제 창 안에 남는다", () => {
    // 위젯 위쪽 밖에 걸친 머리
    const head = clampPlace({ x: 0.3, y: -0.3, w: 0.4, ...flat }, 1, win);
    expect(head.y).toBe(-0.3);
    expect(toBox(head, 1, win).top).toBeLessThan(0);
    for (const p of [{ x: -9, y: -9, w: 0 }, { x: 9, y: 9, w: 9 }, { x: 0.5, y: 0.5, w: 0.3 }]) {
      for (const ratio of [0.4, 1, 3]) {
        const c = clampPlace(p, ratio, win);
        const b = toBox(c, ratio, win);
        expect(c.w).toBeGreaterThanOrEqual(MINI.picture.minW);
        expect(c.w).toBeLessThanOrEqual(MINI.picture.maxW);
        expect(b.left + b.width / 2).toBeGreaterThanOrEqual(-canvas.margin - 1);
        expect(b.left + b.width / 2).toBeLessThanOrEqual(win.width + canvas.margin + 1);
        expect(b.top + b.height / 2).toBeGreaterThanOrEqual(-canvas.margin - 1);
        expect(b.top + b.height / 2).toBeLessThanOrEqual(win.height + canvas.margin + 1);
      }
    }
  });
  it("자리를 다듬어도 기울기와 뒤집기는 그대로다", () => {
    expect(clampPlace({ x: 9, y: 0, w: 0.3, rot: 30, flip: true }, 1, win)).toMatchObject({ rot: 30, flip: true });
  });
  it("기울기는 -180~180도로 맞추고, 끌어서 돌릴 때는 0도와 90도 근처에서 딱 맞춘다", () => {
    expect(tidyAngle(190)).toBe(-170);
    expect(tidyAngle(-190)).toBe(170);
    expect(tidyAngle(360)).toBe(0);
    expect(tidyAngle(Number.NaN)).toBe(0);
    expect(tidyAngle(3, true)).toBe(0);
    expect(tidyAngle(87, true)).toBe(90);
    expect(tidyAngle(-177, true)).toBe(180);
    expect(tidyAngle(40, true)).toBe(40);
    expect(tidyAngle(3)).toBe(3);
  });
  it("기울이거나 뒤집지 않은 그림에는 변형을 걸지 않는다", () => {
    expect(turnStyle(flat)).toBeUndefined();
    expect(turnStyle({ rot: 15, flip: false })).toBe("rotate(15deg)");
    expect(turnStyle({ rot: 0, flip: true })).toBe("rotate(0deg) scaleX(-1)");
  });
  it("기울이고 뒤집은 그림 위의 마우스 자리를 원래 그림의 자리로 되돌린다", () => {
    const size = { width: 100, height: 40 };
    const center = { x: 200, y: 200 };
    // 안 돌렸으면 그대로: 가운데는 그림의 가운데
    expect(untwist({ x: 200, y: 200 }, center, size, flat)).toEqual({ x: 50, y: 20 });
    expect(untwist({ x: 240, y: 190 }, center, size, flat)).toEqual({ x: 90, y: 10 });
    // 시계 방향으로 90도 돌리면, 그림의 오른쪽 끝이 화면에서는 아래쪽에 온다
    const turned = untwist({ x: 200, y: 245 }, center, size, { rot: 90, flip: false });
    expect(turned.x).toBeCloseTo(95);
    expect(turned.y).toBeCloseTo(20);
    // 좌우를 뒤집으면 화면의 오른쪽이 그림의 왼쪽이다
    expect(untwist({ x: 240, y: 200 }, center, size, { rot: 0, flip: true })).toEqual({ x: 10, y: 20 });
  });
  it("판은 위젯 밖으로 나가지 않고 내용이 보일 만큼은 크다", () => {
    for (const b of [{ x: -1, y: -1, w: 0, h: 0 }, { x: 2, y: 2, w: 5, h: 5 }, { x: 0.9, y: 0.9, w: 0.8, h: 0.6 }]) {
      const c = clampPanel(b);
      expect(c.w).toBeGreaterThanOrEqual(MINI.panel.minW);
      expect(c.h).toBeGreaterThanOrEqual(MINI.panel.minH);
      insideWidget(panelToBox(c, win));
    }
    expect(panelFromBox(panelToBox({ x: 0.1, y: 0.2, w: 0.8, h: 0.7 }, win), win).w).toBeCloseTo(0.8, 1);
    // 기본 자리도 이 규칙을 지킨다
    expect(clampPanel(MINI.defaultPanel)).toEqual(MINI.defaultPanel);
    expect(clampPanel(MINI.defaultPanelPhoto)).toEqual(MINI.defaultPanelPhoto);
  });
  it("판을 가장자리 가까이 가져가면 틈 없이 딱 붙는다", () => {
    const w = { width: 380, height: 280 };
    expect(snapPanel({ left: 5, top: -3, width: 200, height: 150 }, w)).toEqual({ left: 0, top: 0, width: 205, height: 147 });
    expect(snapPanel({ left: 100, top: 60, width: 276, height: 214 }, w)).toEqual({ left: 100, top: 60, width: 280, height: 220 });
    const far = { left: 40, top: 30, width: 200, height: 180 };
    expect(snapPanel(far, w)).toEqual(far);
    // 가득 채운 판은 위젯과 정확히 같은 크기다
    expect(panelToBox(clampPanel(panelFromBox(snapPanel({ left: 4, top: 4, width: win.width - 10, height: win.height - 10 }, win), win)), win))
      .toEqual({ left: 0, top: 0, width: win.width, height: win.height });
  });
  it("아무것도 안 옮겼으면 기본 자리와 같고, 옮기면 그 자리를 쓴다", () => {
    const base = emptyData().settings.mini;
    const auto = miniLayout("cutout", 0.6);
    const scene = miniScene({ ...base, image: img }, { hasImage: true, kind: "cutout", ratio: 0.6 });
    expect(scene.character).toEqual(auto.character);
    expect(scene.panel).toEqual(auto.panel);
    expect(scene.characterTurn).toEqual({ rot: 0, flip: false, front: false });

    const moved = miniScene({
      ...base, image: img, place: { x: 0.5, y: -0.2, w: 0.4, rot: -15, flip: true }, front: true,
      panel: { ...base.panel, box: { x: 0, y: 0.2, w: 0.8, h: 0.8 } },
      stickers: [
        { id: "a", image: img, ratio: 1, front: true, x: 0.8, y: -0.1, w: 0.4, rot: 20, flip: false },
        { id: "b", image: img, ratio: 2, front: false, x: -0.2, y: 0.5, w: 0.2, ...flat },
      ],
    }, { hasImage: true, kind: "cutout", ratio: 0.6 });
    expect(moved.character.left).toBe(Math.round(0.5 * win.width));
    expect(moved.character.top).toBe(Math.round(-0.2 * win.height));
    expect(moved.characterTurn).toEqual({ rot: -15, flip: true, front: true });
    expect(moved.panel).toEqual(panelToBox({ x: 0, y: 0.2, w: 0.8, h: 0.8 }, win));
    // 소품은 적힌 순서(뒤에 있는 것부터)를 지키고, 위젯 밖에 걸친 자리도 그대로다
    expect(moved.stickers.map((s) => s.id)).toEqual(["a", "b"]);
    expect(moved.stickers[0]).toMatchObject({ rot: 20, flip: false, front: true });
    expect(moved.stickers[0].box.top).toBeLessThan(0);
    expect(moved.stickers[0].box.left + moved.stickers[0].box.width).toBeGreaterThan(win.width);
    expect(moved.stickers[1].box.left).toBeLessThan(0);
  });
  it("배경 없는 그림은 옮길 수 있고, 사진 카드는 옮긴 자리와 판 앞 설정을 쓰지 않는다", () => {
    const base = { ...emptyData().settings.mini, place: { x: 0.5, y: 0.2, w: 0.3, rot: 10, flip: false }, front: true };
    expect(miniScene(base, { hasImage: false, kind: "cutout", ratio: 0.68 }).character.left).toBe(Math.round(0.5 * win.width));
    const photo = miniScene({ ...base, image: img, kind: "photo" }, { hasImage: true, kind: "photo", ratio: 1.5 });
    expect(photo.character).toEqual({ left: 0, top: 0, width: win.width, height: win.height });
    expect(photo.characterTurn).toEqual({ rot: 0, flip: false, front: false });
  });

  it("예전 백업 파일에는 작은 창 설정이 없어도 기본값으로 열린다", () => {
    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.mini;
    expect(parseBackup(JSON.stringify(old)).settings.mini).toEqual(emptyData().settings.mini);
  });
  it("기울기와 뒤집기가 없던 예전 자리는 똑바로 선 것으로 읽는다", () => {
    const d = JSON.parse(exportText(emptyData()));
    d.settings.mini.place = { x: 0.1, y: 0.2, w: 0.5 };
    d.settings.mini.stickers = [{ id: "s", image: img, ratio: 1, front: true, x: 0, y: 0, w: 0.3 }];
    delete d.settings.mini.front;
    const m = parseBackup(JSON.stringify(d)).settings.mini;
    expect(m.place).toEqual({ x: 0.1, y: 0.2, w: 0.5, rot: 0, flip: false });
    expect(m.stickers[0]).toMatchObject({ rot: 0, flip: false });
    expect(m.front).toBe(false);
  });
  it("꾸민 내용은 백업 파일에 담겼다가 그대로 돌아온다", () => {
    const d = emptyData();
    d.settings.mini = {
      ...d.settings.mini, image: img, kind: "photo", focusX: 10, focusY: 80, pinned: false, front: true,
      place: { x: 0.2, y: -0.3, w: 0.6, rot: -30, flip: true },
      stickers: [{ id: "s1", image: img, ratio: 1.5, front: false, x: 1.1, y: -0.2, w: 0.25, rot: 45, flip: true }],
      panel: { shape: "bubble", box: { x: 0.05, y: 0.3, w: 0.9, h: 0.65 }, color: "#223344", opacity: 0.8, rows: 0.4, radius: 8, border: false },
      text: { font: "custom", custom: { id: "abc-123", name: "손글씨" }, scale: 1.15, color: "#112233" },
      buttons: { shape: "circle", color: "#aa3366", clear: true, icons: "emoji", hidden: ["pin"] },
      tabs: ["schedule", "todo"],
    };
    expect(parseBackup(exportText(d)).settings.mini).toEqual(d.settings.mini);
  });
  it("큰 화면의 그림과 작은 창의 그림은 따로 저장된다", () => {
    const d = emptyData();
    d.settings.sticker = "data:image/png;base64,BBBB";
    expect(parseBackup(exportText(d)).settings.mini.image).toBeNull();
    d.settings.sticker = null;
    d.settings.mini.image = img;
    const back = parseBackup(exportText(d)).settings;
    expect(back.sticker).toBeNull();
    expect(back.mini.image).toBe(img);
  });
  it("이상한 꾸미기 값은 버리거나 범위 안으로 고친다", () => {
    const d = JSON.parse(exportText(emptyData()));
    d.settings.mini = {
      image: "javascript:alert(1)", kind: "??", focusX: 999, focusY: "a", size: "huge", pinned: false, front: "yes",
      place: { x: "a", y: 0, w: 1 },
      stickers: [
        { id: "ok", image: img, ratio: 1, front: true, x: 0, y: 0, w: 0.3, rot: 9999, flip: "yes" },
        { id: "bad", image: "http://example.com/a.png", ratio: 1, front: true, x: 0, y: 0, w: 0.3 },
        ...Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, image: img, ratio: 1, front: true, x: 0, y: 0, w: 0.3 })),
      ],
      panel: { shape: "star", box: { x: 0, y: 0, w: 0.01, h: 9 }, color: "red", opacity: 0, radius: 999, border: "yes" },
      text: { font: "custom", custom: { id: "../../etc", name: 5 }, scale: 99, color: "blue" },
      buttons: { shape: "blob", color: 3, clear: "yes", icons: "gif", hidden: ["close", "pin", "pin"] },
      tabs: ["memo", "memo", "calendar"],
    };
    const m = parseBackup(JSON.stringify(d)).settings.mini;
    expect(m.image).toBeNull();
    expect(m.kind).toBe("cutout");
    expect(m.focusX).toBe(100);
    expect(m.pinned).toBe(false);
    expect(m.front).toBe(false);
    expect("size" in m).toBe(false);
    expect(m.place).toBeNull();
    expect(m.stickers).toHaveLength(MINI.sticker.max);
    expect(m.stickers.some((s) => s.id === "bad")).toBe(false);
    expect(m.stickers[0]).toMatchObject({ id: "ok", rot: 180, flip: false });
    // 이름표가 이상한 글꼴은 버리고 기본 글꼴로 돌아간다
    expect(m.text).toEqual({ font: "default", custom: null, scale: MINI.text.scaleMax, color: null });
    // 닫기 단추는 숨길 수 없다
    expect(m.buttons).toEqual({ shape: "soft", color: null, clear: false, icons: "line", hidden: ["pin"] });
    expect(m.tabs).toEqual(["memo"]);
    expect(m.panel).toEqual({ shape: "card", box: { x: 0, y: 0, w: MINI.panel.minW, h: 1 }, color: null, opacity: MINI.panel.opacityMin, rows: 1, radius: MINI.panel.radiusMax, border: true });
  });
  it("보이는 칸이 하나도 없게 되지는 않는다", () => {
    const d = JSON.parse(exportText(emptyData()));
    d.settings.mini.tabs = [];
    expect(parseBackup(JSON.stringify(d)).settings.mini.tabs).toEqual(["todo", "schedule", "memo"]);
  });
  it("말풍선 꼬리는 캐릭터가 있는 쪽을 향하고 모서리를 피한다", () => {
    const panel = { left: 130, top: 10, width: 240, height: 260 };
    expect(bubbleTail(panel, { left: 10, top: 80, width: 100, height: 180 }, 22)).toEqual({ side: "left", at: 160 });
    expect(bubbleTail({ left: 10, top: 120, width: 360, height: 150 }, { left: 150, top: 0, width: 80, height: 100 }, 22).side).toBe("top");
    const corner = bubbleTail(panel, { left: 0, top: 0, width: 40, height: 20 }, 22);
    expect(corner.at).toBeGreaterThanOrEqual(22 + MINI.bubbleTail);
    // 캐릭터가 판 안에 있으면(사진 카드) 왼쪽 가운데에 단다
    expect(bubbleTail(panel, { left: 0, top: 0, width: 380, height: 280 }, 22)).toEqual({ side: "left", at: 130 });
  });
  it("말풍선 길은 꼬리가 판 밖으로 나가고 닫힌 한 덩어리다", () => {
    const d = bubblePath(240, 260, 22, { side: "left", at: 130 }, 1.5);
    expect(d.startsWith("M")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(d).toContain(`L${1.5 - MINI.bubbleTail} 130`);
    expect(bubblePath(240, 260, 22, { side: "right", at: 100 })).toContain(`L${240 + MINI.bubbleTail} 100`);
    expect(bubblePath(100, 50, 999, { side: "top", at: 50 })).not.toContain("NaN");
  });
  it("모양 파일은 꾸민 것만 담고, 불러오면 같은 모양이 된다", () => {
    const d = emptyData();
    d.todos = [{ id: "t", text: "비밀 할 일", date: "2026-12-28", done: false }];
    d.settings.mini = { ...d.settings.mini, image: img, tabs: ["memo", "todo"], pinned: false, text: { font: "mono", custom: null, scale: 1.1, color: null } };
    const text = exportDesignText(designOf(d.settings.mini));
    expect(text).not.toContain("비밀 할 일");
    expect("pinned" in parseDesign(text)).toBe(false);
    expect(parseDesign(text)).toEqual(designOf(d.settings.mini));
    expect(() => parseDesign("{}")).toThrow("모양 파일이 아니에요");
    expect(() => parseDesign("not json")).toThrow("읽을 수 없어요");
    expect(() => parseDesign(exportText(d))).toThrow("모양 파일이 아니에요");
  });
  it("저장해 둔 모양은 백업 파일에 담기고, 정해 둔 개수까지만 읽는다", () => {
    const d = emptyData();
    const design = designOf({ ...d.settings.mini, image: img });
    d.settings.miniPresets = Array.from({ length: MINI.presets.max + 3 }, (_, i) => ({ id: `p${i}`, name: `모양 ${i}`, design }));
    const back = parseBackup(exportText(d)).settings.miniPresets;
    expect(back).toHaveLength(MINI.presets.max);
    expect(back[0]).toEqual({ id: "p0", name: "모양 0", design });
  });

  it("큰 화면 글꼴과 작은 창 글꼴은 따로 저장되고, 예전 백업에는 없어도 열린다", () => {
    const d = emptyData();
    d.settings.font = { font: "custom", custom: { id: "big-1", name: "큰 화면용" } };
    d.settings.mini.text = { ...d.settings.mini.text, font: "serif" };
    const back = parseBackup(exportText(d)).settings;
    expect(back.font).toEqual(d.settings.font);
    expect(back.mini.text.font).toBe("serif");
    expect(back.mini.text.custom).toBeNull();

    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.font;
    expect(parseBackup(JSON.stringify(old)).settings.font).toEqual({ font: "default", custom: null });
    old.settings.font = { font: "custom", custom: null };
    expect(parseBackup(JSON.stringify(old)).settings.font.font).toBe("default");
  });
  it("쓰고 있는 글꼴 파일은 큰 화면, 작은 창, 저장해 둔 모양에서 모두 찾는다", () => {
    const d = emptyData();
    d.settings.font = { font: "custom", custom: { id: "a", name: "A" } };
    d.settings.mini.text = { ...d.settings.mini.text, custom: { id: "b", name: "B" } };
    d.settings.miniPresets = [{ id: "p", name: "모양", design: designOf({ ...d.settings.mini, text: { ...d.settings.mini.text, custom: { id: "c", name: "C" } } }) }];
    expect(fontsInUse(d.settings).sort()).toEqual(["a", "b", "c"]);
    expect(fontsInUse(emptyData().settings)).toEqual([]);
  });
});

describe("큰 화면 꾸미기", () => {
  const PNG = "data:image/png;base64,AAAA";
  const grid = () => tidy(defaultLayout().filter((i) => inGrid(emptyData().settings, i.id)));

  it("처음에는 달력과 D-day가 옆줄에, 계산기는 단추에 있고 가운데에는 할 일, 일정, 메모가 있다", () => {
    const s = emptyData().settings;
    expect(sideIds(s)).toEqual(["calendar", "dday"]);
    expect(readingOrder(grid())).toEqual(["todo", "schedule", "memo"]);
    expect(inGrid(s, "calc")).toBe(false);
  });
  it("숨긴 칸은 옆줄에서도 가운데에서도 빠진다", () => {
    const s = { ...emptyData().settings, hidden: ["calendar", "memo"] as const };
    expect(sideIds({ ...s, hidden: [...s.hidden] })).toEqual(["dday"]);
    expect(inGrid({ ...s, hidden: [...s.hidden] }, "memo")).toBe(false);
  });
  it("옆줄에서 가운데로 옮긴 칸은 가운데 묶음에 들어간다", () => {
    const s = emptyData().settings;
    s.big.side = ["dday"];
    expect(inGrid(s, "calendar")).toBe(true);
  });
  it("두 칸의 자리를 맞바꿔도 겹치지 않고, 순서 바꾸기는 앞뒤 칸과 자리를 바꾼다", () => {
    const swapped = swapSlots(grid(), "todo", "schedule");
    expect(readingOrder(swapped)).toEqual(["schedule", "todo", "memo"]);
    for (const a of swapped) for (const b of swapped) if (a.id !== b.id) expect(collides(a, b)).toBe(false);
    expect(readingOrder(shiftOrder(grid(), "memo", -1))).toEqual(["todo", "memo", "schedule"]);
    // 맨 앞 칸은 더 앞으로 갈 수 없다
    expect(shiftOrder(grid(), "todo", -1)).toEqual(grid());
  });
  it("옆줄 순서를 바꾼다. 끝에서는 그대로다", () => {
    expect(shiftSide(["calendar", "dday"], "dday", -1)).toEqual(["dday", "calendar"]);
    expect(shiftSide(["calendar", "dday"], "dday", 1)).toEqual(["calendar", "dday"]);
  });
  it("칸 모양은 따로 고른 것이 먼저고, 옆줄은 말풍선이 되지 않는다", () => {
    const card = { ...emptyBig().card, shape: "bubble" as const, each: { memo: { shape: "glass" as const } } };
    expect(shapeOf(card, "todo")).toBe("bubble");
    expect(shapeOf(card, "memo")).toBe("glass");
    expect(shapeOf(card, "side")).toBe("card");
  });
  it("모서리, 테두리, 비침도 칸마다 따로 바뀐다. 한 칸을 바꿔도 다른 칸은 그대로다", () => {
    const base = emptyBig().card;
    const one = restyle(base, "todo", { radius: 0 });
    expect(styleOf(one, "todo").radius).toBe(0);
    expect(styleOf(one, "schedule").radius).toBe(base.radius);
    expect(styleOf(one, "side").radius).toBe(base.radius);
    const two = restyle(restyle(one, "memo", { border: false }), "memo", { shape: "glass", glass: 0.6 });
    expect(styleOf(two, "memo")).toEqual({ shape: "glass", radius: base.radius, border: false, glass: 0.6 });
    expect(styleOf(two, "todo")).toEqual({ ...styleOf(base, "todo"), radius: 0 });
  });
  it("모든 칸을 고르고 바꾸면 따로 골라 둔 칸도 그 항목만 함께 바뀐다", () => {
    const card = restyle(restyle(emptyBig().card, "todo", { radius: 0, shape: "bubble" }), "all", { radius: 30 });
    expect(styleOf(card, "todo").radius).toBe(30);
    expect(styleOf(card, "memo").radius).toBe(30);
    // 따로 고른 모양은 건드리지 않는다
    expect(styleOf(card, "todo").shape).toBe("bubble");
  });
  it("한 칸에 따로 골라 둔 것을 지우면 모든 칸과 같아진다", () => {
    const card = restyle(emptyBig().card, "todo", { radius: 0, border: false });
    expect(styleOf(unstyle(card, "todo"), "todo")).toEqual(styleOf(emptyBig().card, "todo"));
  });
  it("모양만 칸마다 고를 수 있던 때에 저장한 것도 그대로 열린다", () => {
    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.big.card.each;
    old.settings.big.card.shapes = { todo: "bubble", memo: "glass", calc: "이상한 값" };
    expect(parseBackup(JSON.stringify(old)).settings.big.card.each).toEqual({ todo: { shape: "bubble" }, memo: { shape: "glass" } });
  });
  it("소품은 칸 밖으로 걸칠 수 있지만 멀리 사라지지는 않고, 크기도 정해진 범위에 머문다", () => {
    const s = clampSticker({ anchor: "todo" as const, x: 9, y: -9, w: 9999 });
    expect(s.x).toBe(1 + BIG.sticker.reach);
    expect(s.y).toBe(-BIG.sticker.reach);
    expect(s.w).toBe(BIG.sticker.maxW);
    expect(clampSticker({ anchor: "page" as const, x: 1.4, y: 0.5, w: 1 })).toEqual({ anchor: "page", x: 1, y: 0.5, w: BIG.sticker.minW });
  });
  it("배경: 색만 쓰면 테마 배경색, 그림은 그림이 있을 때만", () => {
    const bg = emptyBig().background;
    expect(backgroundCss(bg)).toBe("var(--bg)");
    expect(backgroundCss({ ...bg, kind: "pattern" })).toContain("gradient");
    expect(backgroundCss({ ...bg, kind: "image", image: null })).toBe("var(--bg)");
    expect(backgroundCss({ ...bg, kind: "image", image: PNG })).toContain(PNG);
  });
  it("오늘의 요약: 할 일 수와 다음 일정", () => {
    const d = emptyData();
    expect(dayStatus(d, "2026-12-28", "2026-12-28", 600)).toBe("할 일이 아직 없어요");
    d.todos = [{ id: "a", text: "예시", date: "2026-12-28", done: true }, { id: "b", text: "예시 2", date: "2026-12-28", done: false }];
    const item = (id: string, start: string, title: string): ScheduleItem => ({ id, title, date: "2026-12-28", start, end: null, place: "", done: false });
    d.schedule = [item("s1", "09:00", "아침 회의"), item("s2", "15:00", "발표 연습")];
    expect(dayStatus(d, "2026-12-28", "2026-12-28", 600)).toBe("할 일 2개 중 1개 완료 · 다음 일정 15:00 발표 연습");
    // 다른 날을 보고 있을 때는 그날의 첫 일정
    expect(dayStatus(d, "2026-12-28", "2026-12-27", 600)).toContain("첫 일정 09:00 아침 회의");
  });
  it("구조를 바꾸기 전에 저장한 파일은 새 기본 배치로 열린다", () => {
    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.big;
    old.settings.layout = [{ id: "todo", x: 0, y: 0, w: 3, h: 6 }];
    const back = parseBackup(JSON.stringify(old));
    expect(back.settings.layout).toEqual(defaultLayout());
    expect(back.settings.big).toEqual(emptyBig());
  });
  it("꾸민 것은 저장했다 불러와도 그대로고, 이상한 값은 버린다", () => {
    const d = emptyData();
    d.settings.big = {
      ...emptyBig(), scale: 1.1, buttons: "round", side: ["dday"],
      background: { kind: "image", pattern: "grid", image: PNG, veil: 0.4 },
      card: { shape: "glass", each: { todo: { shape: "bubble", radius: 0 }, side: { border: true, glass: 0.9 } }, radius: 12, border: false, glass: 0.6 },
      stickers: [{ id: "s", image: PNG, ratio: 1.2, anchor: "todo", x: 0.9, y: -0.1, w: 100, rot: 15, flip: true, front: false }],
    };
    expect(parseBackup(exportText(d))).toEqual(d);
    const bad = JSON.parse(exportText(d));
    bad.settings.big.side = ["todo", "calc", "calendar", "calendar"];
    bad.settings.big.stickers.push({ id: "x", image: "javascript:alert(1)", x: 0, y: 0, w: 10 });
    bad.settings.big.background = { kind: "image", image: "http://example.com/a.png" };
    bad.settings.big.scale = 99;
    const fixed = parseBackup(JSON.stringify(bad)).settings.big;
    expect(fixed.side).toEqual(["calendar"]);
    expect(fixed.stickers).toHaveLength(1);
    expect(fixed.background.kind).toBe("color");
    expect(fixed.scale).toBe(BIG.text.scaleMax);
  });
  it("모양 파일로 내보냈다 불러오면 같은 모양이고, 다른 파일은 받지 않는다", () => {
    const d = emptyData();
    d.settings.big.buttons = "square";
    d.settings.hidden = ["memo"];
    const look = lookOf(d.settings);
    expect(parseLook(exportLookText(look))).toEqual(look);
    expect(() => parseLook(exportText(d))).toThrow("큰 화면 모양 파일이 아니에요");
    expect(() => parseLook("안녕")).toThrow();
  });
  it("저장 공간이 넘칠 것 같으면 그림을 더 받지 않는다", () => {
    expect(hasRoom(emptyData(), 1000)).toBe(true);
    expect(hasRoom(emptyData(), BIG.storageMaxChars)).toBe(false);
  });
});

describe("분위기", () => {
  const PNG = "data:image/png;base64,AAAA";
  it("공책, 클레이, 유리나무, 우주와, 직접 꾸미는 바탕인 기본까지 다섯 가지가 있다", () => {
    expect(SKINS.map((s) => s.id)).toEqual(["note", "soft", "glass", "hud", "flat"]);
    expect(SKINS.find((s) => s.id === "flat")?.name).toBe("기본");
    expect(SKINS.find((s) => s.id === "glass")?.name).toBe("유리나무");
    expect(SKINS.find((s) => s.id === "soft")?.name).toBe("클레이");
    expect(skinSub("soft")).toBe("#e2a07a");
    expect(SKINS.find((s) => s.id === "hud")?.name).toBe("우주");
    expect(SKINS.find((s) => s.id === "note")?.name).toBe("공책");
    expect(backgroundCss(pickSkin(emptyData().settings, "note").big.background)).toContain("/backgrounds/paper-grain.svg");
    expect(backgroundCss(pickSkin(emptyData().settings, "hud").big.background)).toContain("/backgrounds/deep-space.webp");
  });
  it("분위기마다 정해 둔 배경 무늬는 실제로 있는 무늬다", () => {
    for (const s of SKINS) {
      const bg = pickSkin(emptyData().settings, s.id).big.background;
      if (bg.kind === "pattern") expect(BIG.background.patterns.some((p) => p.id === bg.pattern)).toBe(true);
      expect(backgroundCss(bg)).toContain("var(--bg)");
    }
  });
  it("어느 분위기의 색이든 글자가 읽힌다", () => {
    for (const s of SKINS) expect(isReadable(skinTheme(s.id))).toBe(true);
  });
  it("분위기를 고르면 색, 배경, 칸 모양, 단추 모양이 함께 바뀐다", () => {
    const next = pickSkin(emptyData().settings, "glass");
    expect(next.skin).toBe("glass");
    expect(next.theme.bg).toBe("#0e1830");
    expect(next.big.background).toMatchObject({ kind: "pattern", pattern: "tree" });
    expect(next.big.card.shape).toBe("glass");
    expect(next.big.buttons).toBe("soft");
    // 유리나무의 배경은 직접 그린 그림이다
    expect(backgroundCss(next.big.background)).toContain("/backgrounds/glass-tree.webp");
  });
  it("분위기를 바꾸면 통째로 바뀐다. 이전 분위기의 글꼴·캐릭터·소품·작은 창 꾸미기·내 모양은 따라오지 않고, 칸 배치만 따라온다", () => {
    const s = pickSkin(emptyData().settings, "note");
    s.font = { font: "jua", custom: null };
    s.sticker = PNG;
    s.big.stickers = [{ id: "s", image: PNG, ratio: 1, anchor: "todo", x: 0.5, y: 0, w: 100, rot: 0, flip: false, front: true }];
    s.big.side = ["dday"];
    s.big.scale = 1.1;
    s.big.background.image = PNG;
    s.mini.panel.color = "#bfe3ff";
    s.mini.image = PNG;
    s.mini.pinned = false;
    s.miniPresets = [{ id: "m", name: "공책 작은 창", design: designOf(s.mini) }];
    s.bigPresets = [{ id: "b", name: "공책 모양", look: lookOf(s) }];
    s.hidden = ["memo"];
    const next = pickSkin(s, "soft");
    const fresh = freshLook("soft");
    expect(next.skin).toBe("soft");
    expect(next.theme).toEqual(skinTheme("soft"));
    expect(next.font).toEqual({ font: "default", custom: null });
    expect(next.sticker).toBeNull();
    expect(next.big.stickers).toEqual([]);
    expect(next.big.scale).toBe(1);
    expect(next.big.background.image).toBeNull();
    expect(next.big.card).toEqual(fresh.big.card);
    expect(designOf(next.mini)).toEqual(fresh.mini);
    expect(next.bigPresets).toEqual([]);
    expect(next.miniPresets).toEqual([]);
    // 따라오는 것: 칸 배치와 작은 창의 "항상 위"
    expect(next.big.side).toEqual(["dday"]);
    expect(next.hidden).toEqual(["memo"]);
    expect(next.layout).toEqual(s.layout);
    expect(next.mini.pinned).toBe(false);
  });
  it("다른 분위기에 갔다가 돌아오면 그 분위기에서 꾸며 둔 그대로 나온다", () => {
    const s = pickSkin(emptyData().settings, "note");
    s.font = { font: "hi-melody", custom: null };
    s.sticker = PNG;
    s.theme = { ...s.theme, accent: "#123456" };
    s.mini.panel.radius = 4;
    s.bigPresets = [{ id: "b", name: "공책 모양", look: lookOf(s) }];
    const away = pickSkin(s, "hud");
    away.font = { font: "do-hyeon", custom: null };
    away.big.side = ["calendar"];
    const back = pickSkin(away, "note");
    expect(back.font).toEqual({ font: "hi-melody", custom: null });
    expect(back.sticker).toBe(PNG);
    expect(back.theme.accent).toBe("#123456");
    expect(back.mini.panel.radius).toBe(4);
    expect(back.bigPresets.map((p) => p.name)).toEqual(["공책 모양"]);
    // 칸 배치는 마지막에 바꾼 것을 따른다
    expect(back.big.side).toEqual(["calendar"]);
    // 우주에서 고른 글꼴은 우주에 남는다
    expect(pickSkin(back, "hud").font).toEqual({ font: "do-hyeon", custom: null });
    // 지금 분위기의 꾸밈은 보관함에 두 번 들어 있지 않다
    expect(back.looks.note).toBeUndefined();
    expect(Object.keys(back.looks)).toEqual(expect.arrayContaining(["flat", "hud"]));
  });
  it("같은 분위기를 다시 골라도 꾸민 것이 지워지지 않고, '이 분위기를 처음 모습으로'가 되돌린다(내 모양은 남긴다)", () => {
    const s = pickSkin(emptyData().settings, "glass");
    s.font = { font: "jua", custom: null };
    s.sticker = PNG;
    s.bigPresets = [{ id: "b", name: "유리 모양", look: lookOf(s) }];
    expect(switchSkin(s, "glass")).toEqual({});
    const reset = { ...s, ...resetSkin(s) };
    expect(reset.skin).toBe("glass");
    expect(reset.font).toEqual({ font: "default", custom: null });
    expect(reset.sticker).toBeNull();
    expect(reset.theme).toEqual(skinTheme("glass"));
    expect(reset.bigPresets).toHaveLength(1);
  });
  it("분위기마다 간직한 꾸밈은 저장했다 불러와도 그대로고, 그 안에서 쓰는 글꼴 파일도 지우지 않는다", () => {
    const d = emptyData();
    let s = pickSkin(d.settings, "note");
    s.font = { font: "custom", custom: { id: "font-note", name: "내 글꼴" } };
    s.sticker = PNG;
    s = pickSkin(s, "soft");
    d.settings = s;
    expect(parseBackup(exportText(d))).toEqual(d);
    expect(fontsInUse(s)).toContain("font-note");
  });
  it("분위기를 나누기 전에 한 목록에 저장해 둔 내 모양은 각자의 분위기로 옮겨진다", () => {
    const d = emptyData();
    d.settings = pickSkin(d.settings, "soft");
    const raw = JSON.parse(exportText(d));
    const noteLook = lookOf(pickSkin(emptyData().settings, "note"));
    raw.settings.looks = {};
    raw.settings.bigPresets = [{ id: "a", name: "클레이 모양", look: lookOf(d.settings) }, { id: "b", name: "공책 모양", look: noteLook }];
    const read = parseBackup(JSON.stringify(raw)).settings;
    expect(read.bigPresets.map((p) => p.name)).toEqual(["클레이 모양"]);
    expect(read.looks.note?.bigPresets.map((p) => p.name)).toEqual(["공책 모양"]);
    expect(pickSkin(read, "note").bigPresets.map((p) => p.name)).toEqual(["공책 모양"]);
  });
  it("공책을 고르면 공책의 색, 종이 배경, 네모 단추가 된다", () => {
    const next = pickSkin(pickSkin(emptyData().settings, "glass"), "note");
    expect(next.skin).toBe("note");
    expect(next.big.buttons).toBe("square");
    expect(next.theme.accent).toBe("#4a4d52");
    expect(next.big.card.shape).toBe("card");
    expect(next.big.background).toMatchObject({ kind: "pattern", pattern: "paper" });
  });
  it("기본은 장식 없는 바탕이다. 고르면 처음 색과 처음 칸 모양이 된다", () => {
    const back = pickSkin(pickSkin(emptyData().settings, "note"), "flat");
    expect(back.skin).toBe("flat");
    expect(back.theme).toEqual(THEMES[0]);
    expect(back.big.card).toEqual(emptyBig().card);
    expect(back.big.buttons).toBe("soft");
    expect(back.big.background.kind).toBe("color");
  });
  it("공책·클레이·유리나무·우주에는 기본 캐릭터 그림이 있고 파일도 들어 있다. 기본 분위기에는 없다(직접 그린 곰 얼굴을 쓴다)", () => {
    for (const id of ["note", "soft", "glass", "hud"] as const) {
      const src = skinCharacter(id);
      expect(src).toBe(`/characters/${id}.webp`);
      expect(existsSync(`public${src}`)).toBe(true);
    }
    expect(skinCharacter("flat")).toBeNull();
    // 기본 캐릭터는 저장되는 꾸밈이 아니다. 분위기의 처음 모습에서 캐릭터 그림은 비어 있다(사용자가 넣으면 그 그림이 대신 나온다).
    expect(freshLook("hud").sticker).toBeNull();
  });
  it("작은 창의 줄 바탕 비침은 처음에 꺼져 있고(불투명 1), 0~1 사이만 받으며 저장했다 불러와도 그대로다", () => {
    expect(emptyData().settings.mini.panel.rows).toBe(1);
    const d = emptyData();
    d.settings.mini.panel.rows = 0.3;
    expect(parseBackup(exportText(d)).settings.mini.panel.rows).toBe(0.3);
    const raw = JSON.parse(exportText(d));
    raw.settings.mini.panel.rows = -5;
    expect(parseBackup(JSON.stringify(raw)).settings.mini.panel.rows).toBe(0);
    delete raw.settings.mini.panel.rows;   // 이 값이 없던 때의 파일은 불투명으로 연다
    expect(parseBackup(JSON.stringify(raw)).settings.mini.panel.rows).toBe(1);
  });
  it("분위기마다 정해 둔 기본 글꼴은 글꼴 목록에 있고, 글꼴 파일과 허락글이 함께 들어 있다", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const files = [...css.matchAll(/url\("\/fonts\/([\w-]+\.woff2)"\)/g)].map((m) => m[1]);
    expect(files.length).toBe(18);
    for (const f of files) expect(existsSync(`public/fonts/${f}`)).toBe(true);
    const bundled = MINI.fonts.filter((f) => f.stack.includes("var(--font-sans)"));
    expect(bundled).toHaveLength(12);
    for (const f of bundled) {
      expect(existsSync(`public/fonts/licenses/${f.id}-OFL.txt`)).toBe(true);
      expect(css).toContain(`font-family: "${f.stack.split("'")[1]}"`);
    }
    expect(skinFontStack("note")).toContain("Gaegu");
    expect(skinFontStack("soft")).toContain("Jua");
    expect(skinFontStack("glass")).toContain("Gowun Batang");
    expect(skinFontStack("hud")).toContain("Orbit");
    expect(skinFontStack("flat")).toBeNull();
  });
  it("함께 넣은 글꼴을 고르면 저장했다 불러와도 그대로다", () => {
    const d = emptyData();
    d.settings.font = { font: "jua", custom: null };
    expect(parseBackup(exportText(d)).settings.font.font).toBe("jua");
  });
  it("요일마다 해·달·행성이 하나씩 짝지어지고, 그림이 모두 들어 있다", () => {
    expect(planetOf("2026-12-27").name).toBe("해"); // 일요일
    expect(planetOf("2026-12-28").name).toBe("달");
    expect(planetOf("2026-12-29").name).toBe("화성");
    expect(planetOf("2026-12-30").name).toBe("수성");
    expect(planetOf("2026-12-31").name).toBe("목성");
    expect(planetOf("2027-01-01").name).toBe("금성");
    expect(planetOf("2027-01-02").name).toBe("토성");
    for (const p of PLANETS) expect(existsSync(`public/planets/${p.id}.webp`)).toBe(true);
  });
  it("유리 조절은 처음에 0이고, 올린 값은 저장했다 불러와도 그대로다", () => {
    expect(emptyBig().glass).toEqual({ solid: 0, contrast: 0 });
    expect(glassMark(emptyBig().glass)).toBeUndefined();
    const d = emptyData();
    d.settings.big.glass = { solid: 0.35, contrast: 0.8 };
    const back = parseBackup(exportText(d)).settings.big.glass;
    expect(back).toEqual({ solid: 0.35, contrast: 0.8 });
    expect(glassMark(back)).toBe("solid contrast");
    expect(glassMark({ solid: 0, contrast: 0.5 })).toBe("contrast");
    expect(glassVars(back)).toEqual({ "--glass-o": 0.35, "--glass-c": 0.8 });
    // 유리 조절이 없던 때의 파일은 0으로, 켜고 끄기로 저장하던 때의 파일은 끝까지 올린 것으로 읽는다. 범위를 벗어난 값은 0~1로 맞춘다
    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.big.glass;
    expect(parseBackup(JSON.stringify(old)).settings.big.glass).toEqual({ solid: 0, contrast: 0 });
    old.settings.big.glass = { tint: true, solid: false, contrast: true };
    expect(parseBackup(JSON.stringify(old)).settings.big.glass).toEqual({ solid: 0.6, contrast: 1 });
    old.settings.big.glass = { solid: 7, contrast: -3 };
    expect(parseBackup(JSON.stringify(old)).settings.big.glass).toEqual({ solid: 1, contrast: 0 });
  });
  it("꾸며 둔 분위기마다 어울리는 글꼴이 세 가지씩 있고, 그 분위기의 기본 글꼴이 그 안에 있다", () => {
    const fonts = MINI.fonts as { id: string; skin?: string }[];
    for (const s of SKINS.filter((x) => x.id !== "flat")) {
      const fits = fonts.filter((f) => f.skin === s.id);
      expect(fits).toHaveLength(3);
      expect(fits.map((f) => f.id)).toContain((s as { font?: string }).font);
    }
    expect(fonts.filter((f) => f.skin === "flat")).toHaveLength(0);
  });
  it("처음 여는 화면과 처음 모양으로 되돌리기는 기본이다", () => {
    const s = emptyData().settings;
    expect(s.skin).toBe("flat");
    expect(s.theme).toEqual(THEMES[0]);
    expect(s.big).toEqual(emptyBig());
    expect(firstLook()).toEqual({ skin: "flat", theme: THEMES[0], big: emptyBig() });
  });
  it("기본 위에 꾸며 저장한 내 모양은 기본으로 남고, 공책이 flat 이름표를 쓰던 때 저장한 것만 공책으로 읽는다", () => {
    const d = emptyData();
    d.settings.bigPresets = [{ id: "p1", name: "내가 꾸민 것", look: lookOf({ ...d.settings, theme: { id: "c1", name: "내 색", accent: "#336699", bg: "#ffffff", text: "#222222" } }) }];
    expect(parseBackup(exportText(d)).settings.bigPresets[0].look.skin).toBe("flat");
    const old = JSON.parse(exportText(d));
    old.settings.theme = { id: "skin-flat", name: "공책", accent: "#4a4d52", bg: "#c6b596", text: "#303236" };
    expect(parseBackup(JSON.stringify(old)).settings.skin).toBe("note");
    const paper = JSON.parse(exportText(d));
    paper.settings.big.background = { ...paper.settings.big.background, kind: "pattern", pattern: "paper" };
    expect(parseBackup(JSON.stringify(paper)).settings.skin).toBe("note");
  });
  it("저장했다 불러와도 그대로고, 모르는 분위기는 기본으로 연다. 모양 파일에도 분위기가 담긴다", () => {
    const d = emptyData();
    d.settings = pickSkin(d.settings, "soft");
    expect(parseBackup(exportText(d))).toEqual(d);
    expect(parseLook(exportLookText(lookOf(d.settings))).skin).toBe("soft");
    const bad = JSON.parse(exportText(d));
    bad.settings.skin = "없는 분위기";
    expect(parseBackup(JSON.stringify(bad)).settings.skin).toBe("flat");
    const old = JSON.parse(exportText(emptyData()));
    delete old.settings.skin;
    expect(parseBackup(JSON.stringify(old)).settings.skin).toBe("flat");
  });
  it("밤의 등불은 유리 숲과 합쳐져 유리나무가 됐다. 예전에 밤의 등불을 골라 둔 화면은 유리나무로 열리고 고른 색은 그대로다", () => {
    const old = JSON.parse(exportText(emptyData()));
    old.settings.skin = "glow";
    old.settings.theme = { id: "skin-glow", name: "밤의 등불", accent: "#f0a63a", bg: "#100f0e", text: "#f3eee5" };
    const read = parseBackup(JSON.stringify(old)).settings;
    expect(read.skin).toBe("glass");
    expect(read.theme.accent).toBe("#f0a63a");
    expect(readSkin("glow")).toBe("glass");
    expect(readSkin("glass")).toBe("glass");
    expect(readSkin(3)).toBe("flat");
  });
  it("꾸며 둔 분위기에는 보조색이 있고, 기본은 포인트 색을 그대로 쓴다", () => {
    for (const s of SKINS.filter((x) => x.id !== "flat")) expect(skinSub(s.id)).toMatch(/^#[0-9a-f]{6}$/);
    expect(skinSub("flat")).toBe("var(--accent)");
  });
  it("잠깐 있었던 단추 모양 \"잎\"은 없앴다. 잎으로 저장된 화면은 둥근 네모로 열린다", () => {
    const old = JSON.parse(exportText(emptyData()));
    old.settings.big.buttons = "leaf";
    expect(parseBackup(JSON.stringify(old)).settings.big.buttons).toBe("soft");
    expect(Object.keys(BIG.buttons)).toEqual(["soft", "round", "square"]);
  });
});

describe("예시 데이터로 체험하기", () => {
  it("주소에 demo가 붙었을 때만 체험이다", () => {
    expect(demoMode("")).toBe(null);
    expect(demoMode("?x=1")).toBe(null);
    expect(demoMode("?demo=1")).toBe("page");
    expect(demoMode("?demo=embed")).toBe("embed");
  });
  it("언제 열어도 오늘 것으로 보인다", () => {
    for (const today of ["2026-12-28", "2027-01-01"]) {
      const d = demoData(today);
      expect(todosOn(d, today).length).toBeGreaterThanOrEqual(5);
      expect(todosOn(d, today).some((t) => t.done)).toBe(true);
      expect(d.schedule.filter((s) => s.date === today).length).toBeGreaterThanOrEqual(3);
      expect(d.ddays.every((x) => x.date > today)).toBe(true);
      expect(dayStatus(d, today, today, 600)).toContain("다음 일정");
    }
  });
  it("저장하는 형식에 맞는 내용이다(불러오기를 거쳐도 그대로다)", () => {
    const d = demoData("2026-12-28");
    expect(parseBackup(exportText(d))).toEqual(d);
  });
});

describe("인터넷이 끊겼을 때", () => {
  it("보관할 테마 파일이 실제로 있다", () => {
    const files = allSkinAssets();
    expect(files.length).toBeGreaterThan(8);
    for (const f of files) expect(existsSync(`public${f}`), f).toBe(true);
  });
  it("스타일에 적힌 글꼴 파일은 모두 글꼴 목록에도 있다", () => {
    const s = emptyData().settings;
    const css = [...new Set(readFileSync("app/globals.css", "utf8").match(/\/fonts\/[\w-]+\.woff2/g))].sort();
    const listed = MINI.fonts.flatMap((f) => assetsOf({ ...s, font: { ...s.font, font: f.id as SettingsT["font"]["font"] } })).filter((x) => x.startsWith("/fonts/")).sort();
    expect(listed).toEqual(css);
  });
  it("기본 테마는 받을 파일이 없고, 내 그림을 넣으면 기본 캐릭터를 받지 않는다", () => {
    const s = emptyData().settings;
    expect(assetsOf(s)).toEqual([]);
    const glass = { ...s, ...switchSkin(s, "glass") };
    expect(assetsOf(glass)).toContain("/characters/glass.webp");
    expect(assetsOf({ ...glass, sticker: "data:image/png;base64,x" })).not.toContain("/characters/glass.webp");
  });
});

describe("잘못 적었을 때의 안내", () => {
  it("빈칸과 띄어쓰기만 있는 글은 막는다", () => {
    expect(checkText("", 200, "적어 주세요")).toBe("적어 주세요");
    expect(checkText("   ", 200, "적어 주세요")).toBe("적어 주세요");
    expect(checkText(" 과제 ", 200, "적어 주세요")).toBeNull();
  });
  it("긴 글은 몇 자를 줄여야 하는지 알려 준다", () => {
    expect(checkLength("가".repeat(200), 200)).toBeNull();
    expect(checkLength("가".repeat(203), 200)).toContain("3자를 줄여");
  });
  it("이상한 연도와 비어 있는 날짜를 막는다", () => {
    expect(checkDay("2026-12-31")).toBeNull();
    expect(checkDay("")).toContain("골라");
    for (const y of ["0001-01-01", "0026-12-31", "1899-12-31", "2200-01-01", "9999-12-31"]) expect(checkDay(y), y).toContain("연도");
  });
  it("시각은 둘 다 적고 끝이 더 늦어야 한다", () => {
    expect(checkTimes(null, null)).toBeNull();
    expect(checkTimes("10:00", "11:00")).toBeNull();
    expect(checkTimes("", "11:00")).toContain("모두");
    expect(checkTimes("10:00", "")).toContain("모두");
    expect(checkTimes("15:00", "14:00")).toContain("늦어야");
  });
});

describe("지난 기록", () => {
  const D = "2026-12-29";
  let n = 0;
  const id = () => `h${++n}`;
  const base = () => {
    const d = emptyData();
    d.todos = [{ id: "a", text: "끝낸 일", date: D, done: true }, { id: "b", text: "남은 일", date: D, done: false }];
    d.rules = [{ id: "r", text: "물 마시기", repeat: "daily", startDate: "2026-12-01", endDate: null, doneDates: [D], skipDates: [] }];
    d.memos = [{ id: "m", text: "메모", date: null, updatedAt: 1 }, { id: "e", text: "  ", date: null, updatedAt: 1 }];
    return d;
  };
  it("완료 정리한 것이 남는다", () => {
    const d = base();
    const past = keepPast(d, clearDone(d, D), 5, id).history;
    expect(past.map((p) => [p.text, p.done, p.date])).toEqual([["끝낸 일", true, D], ["물 마시기", true, D]]);
  });
  it("내일로 미룬 것은 지운 것이 아니다. 빈 메모는 남기지 않는다", () => {
    const d = base();
    expect(keepPast(d, postpone(d, ["b"], D, id), 5, id).history).toEqual([]);
    expect(keepPast(d, { ...d, memos: [] }, 5, id).history.map((p) => p.text)).toEqual(["메모"]);
  });
  it("반복을 이 날부터 모두 지운 것도 남는다", () => {
    const d = base();
    expect(keepPast(d, removeTodo(d, "r", D, "forward"), 5, id).history.map((p) => p.text)).toEqual(["물 마시기"]);
  });
  it("정한 개수까지만, 최근 것부터 남고, 저장했다 읽어도 그대로다", () => {
    let d = emptyData();
    for (let i = 0; i <= HISTORY.max; i++) {
      const before = { ...d, memos: [{ id: `x${i}`, text: `메모 ${i}`, date: null, updatedAt: 1 }] };
      d = keepPast(before, { ...before, memos: [] }, i, id);
    }
    expect(d.history).toHaveLength(HISTORY.max);
    expect(d.history[0].text).toBe(`메모 ${HISTORY.max}`);
    expect(parseBackup(exportText(d)).history).toEqual(d.history);
  });
  it("지난 기록이 없던 예전 저장 내용도 열린다", () => {
    const old = JSON.parse(exportText(base()));
    delete old.history;
    expect(parseBackup(JSON.stringify(old)).history).toEqual([]);
    expect(parseBackup(JSON.stringify({ ...old, history: [{ kind: "이상함" }, 3, null] })).history).toEqual([]);
  });
});
