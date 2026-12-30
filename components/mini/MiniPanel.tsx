"use client";
import { skinSub, glassMark, glassVars } from "@/lib/skin";
import { contrast, isHex, palette } from "@/lib/color";
import { formatDate } from "@/lib/date";
import { desktop } from "@/lib/desktop";
import { useEffect, useRef } from "react";
import { useFontFamily } from "@/lib/fontStore";
import { bubblePath, type Box, type Tail } from "@/lib/mini";
import { closeWebMini, focusMain } from "@/lib/pwa";
import { update } from "@/lib/store";
import type { AppData, MiniButton, MiniSettings, MiniTab, Theme } from "@/lib/types";
import Icon, { type IconName } from "../Icon";
import MiniMemo from "./MiniMemo";
import MiniSchedule from "./MiniSchedule";
import MiniTodo from "./MiniTodo";

/** 칸의 이름. 칸을 늘리려면 여기와 아래 body, data/mini.json의 tabs, lib/types.ts의 MiniTab에 더한다. */
export const TAB_NAMES: Record<MiniTab, string> = { todo: "할 일", schedule: "일정", memo: "메모" };

/** 창 단추에 쓰는 그림. line은 선 그림(Icon), emoji는 그림 문자 */
const BUTTON_ART: Record<MiniButton | "close", { line: IconName; emoji: string }> = {
  pin: { line: "pin", emoji: "📌" },
  expand: { line: "expand", emoji: "🖥️" },
  close: { line: "close", emoji: "✖️" },
};
/** 단추 모양별 둥글기: [칸 고르기, 체크 칸, 창 단추] */
/** 날짜 글자의 처음 크기와, 줄여도 되는 가장 작은 크기(px) */
const DATE_SIZE = 15;
const DATE_MIN = 10.5;
/** 자리가 모자랄 때 쓰는 짧은 날짜: "12/29 화" */
const shortDate = (key: string) => { const [, m, d] = key.split("-").map(Number); return `${m}/${d} ${formatDate(key).slice(-3, -2)}`; };
const INK_DARK = "#20242b";
const INK_LIGHT = "#f4f6fa";
const BUTTON_RADIUS = { soft: ["10px", "6px", "10px"], circle: ["999px", "999px", "999px"], square: ["3px", "2px", "3px"] } as const;

const setPinned = (pinned: boolean) =>
  update((d) => ({ ...d, settings: { ...d.settings, mini: { ...d.settings.mini, pinned } } }));

/**
 * 사용자가 고른 모양(판 색, 글자, 단추)을 스타일로 바꾼다.
 * 색을 하나라도 고르면 그 조합에서 글자가 읽히도록 lib/color.ts가 글자색과 칸 색을 다시 계산한다.
 * 그래서 어떤 색을 골라도 글자가 안 보이게 되지는 않는다.
 */
function lookStyle(mini: MiniSettings, theme: Theme, font: string | null): React.CSSProperties {
  const { panel, text, buttons } = mini;
  const custom = panel.color || text.color || buttons.color;
  const [tabRadius, checkRadius, buttonRadius] = BUTTON_RADIUS[buttons.shape];
  // 판 색만 고르고 글자색을 안 골랐으면, 그 판에서 더 잘 읽히는 쪽(어두운 글자 / 밝은 글자)을 쓴다.
  // 어두운 분위기에서 밝은 판을 골라도 글자가 흐려지지 않는다.
  const ink = text.color ?? (panel.color && isHex(theme.text) && contrast(theme.text, panel.color) < 7
    ? (contrast(INK_DARK, panel.color) >= contrast(INK_LIGHT, panel.color) ? INK_DARK : INK_LIGHT) : theme.text);
  return {
    ...(custom ? (palette({ ...theme, bg: panel.color ?? theme.bg, accent: buttons.color ?? theme.accent, text: ink }) as React.CSSProperties) : {}),
    "--mini-ground": `color-mix(in srgb, ${panel.color ? "var(--bg)" : "var(--surface)"} ${Math.round(panel.opacity * 100)}%, transparent)`,
    // 우주의 깎인 모서리. 둥글기 값의 두 배만큼 깎되, 창 단추를 침범하지 않게 막는다.
    "--mini-cut": `${Math.min(panel.radius * 2, 24)}px`,
    // 줄 바탕의 불투명한 정도. app/globals.css가 이 값으로 줄 바탕을 비치게 한다.
    "--mini-row-o": panel.rows,
    "--mini-r": tabRadius,
    "--mini-check": checkRadius,
    "--mini-btn-r": buttonRadius,
    // 체크 칸의 색. 단추 바탕이 투명이면 칠하지 않고 체크 표시만 보인다.
    "--mini-check-on": buttons.clear ? "transparent" : "var(--accent-ink)",
    "--mini-check-mark": buttons.clear ? "var(--accent-ink)" : "var(--surface)",
    "--mini-check-off": buttons.clear ? "transparent" : "var(--surface)",
    color: "var(--ink)",
    ...(font ? { fontFamily: font } : {}),
  } as React.CSSProperties;
}

interface Props {
  data: AppData;
  /** 보여 줄 작은 창 설정. 꾸미는 중에는 아직 저장하지 않은 값 */
  mini: MiniSettings;
  date: string;
  box: Box;
  /** 지금 보이는 칸 */
  tab: MiniTab;
  /**
   * body: 판의 바탕과 날짜, 내용. 소품보다 아래에 그린다.
   * controls: 창 단추와 칸 고르기만. 소품보다 위에 그려서 소품에 가려지지 않게 한다.
   * 둘은 같은 뼈대를 쓰고 서로 상대의 자리를 비워 두기 때문에, 겹쳐 놓으면 한 장처럼 보인다.
   */
  layer: "body" | "controls";
  tail?: Tail;
  problem?: string | null;
  onTab?: (tab: MiniTab) => void;
}

/**
 * 할 일·일정·메모가 담긴 판. 작은 창은 "가볍게 확인하는 곳"이라 보기와 체크만 된다.
 * 넣기와 고치기는 큰 화면에서 한다(큰 화면 열기 단추).
 * 위쪽 줄이 없으므로 창 단추(항상 위, 큰 화면, 닫기)도 여기에 있다.
 */
export default function MiniPanel({ data, mini, date, box, tab, layer, tail, problem = null, onTab }: Props) {
  const { panel, text, buttons } = mini;
  const font = useFontFamily(text, data.settings.skin);
  const { pinned } = data.settings.mini;
  const body = layer === "body";
  // 날짜가 한 줄에 다 들어가지 않으면(폭이 넓은 글꼴, 큰 글자) 잘라 내지 않고 글자를 조금씩 줄여 맞춘다.
  const dateRef = useRef<HTMLHeadingElement>(null);
  const hiddenCount = buttons.hidden.length;
  useEffect(() => {
    const el = dateRef.current;
    if (!el || !body) return;
    const fit = () => {
      // 먼저 글자를 줄여 보고, 가장 작게 해도 넘치면 짧은 날짜("12/29 화")로 바꿔 처음 크기부터 다시 맞춘다.
      for (const short of [false, true]) {
        let size = DATE_SIZE;
        el.dataset.short = String(short);
        el.style.fontSize = `${size}px`;
        while (el.scrollWidth > el.clientWidth + 0.5 && size > DATE_MIN) el.style.fontSize = `${(size -= 0.5)}px`;
        if (el.scrollWidth <= el.clientWidth + 0.5) break;
      }
    };
    fit();
    let alive = true;
    document.fonts?.ready.then(() => { if (alive) fit(); });
    return () => { alive = false; };
  }, [body, date, font, text.scale, hiddenCount, box.width, data.settings.skin]);
  const shows = (b: MiniButton) => !buttons.hidden.includes(b);
  const art = (b: MiniButton | "close") => (buttons.icons === "emoji"
    ? <span aria-hidden="true" className="text-[13px] leading-none">{BUTTON_ART[b].emoji}</span>
    : <Icon name={BUTTON_ART[b].line} size={15} />);
  // 단추 바탕이 투명이면 칠하지 않는다. 고른 칸은 색 대신 굵은 글씨와 밑줄로 알린다.
  const clearBtn = buttons.clear ? "hover:bg-transparent" : "";
  const tabOn = buttons.clear ? "font-extrabold text-accent-ink underline decoration-2 underline-offset-4" : "bg-accent font-bold text-on-accent";
  const tabOff = buttons.clear ? "text-muted hover:text-accent-ink" : "text-muted hover:bg-soft";
  const stroke = panel.border ? 3 : 0;
  const card = panel.shape === "card";
  // 두 겹이 같은 자리에 놓이도록 테두리 굵기는 똑같이 잡고, 위 겹에서는 보이지 않게 한다
  const frame: React.CSSProperties = card
    ? { borderRadius: panel.radius, borderWidth: stroke, ...(body ? { background: "var(--mini-ground)" } : { borderColor: "transparent" }) }
    : {};
  /** 이 겹에서 그리지 않는 것은 자리만 차지하게 한다(보이지 않고, 눌리지 않고, 읽어 주지도 않는다) */
  const hideIn = (which: "body" | "controls") => (layer === which ? "invisible" : "pointer-events-auto");

  return (
    <section aria-label={body ? "오늘" : "창 단추와 칸 고르기"} data-skin={data.settings.skin} data-glass={glassMark(data.settings.big.glass)} data-layer={layer} data-shape={panel.shape} data-border={panel.border ? "on" : "off"} data-clear={panel.opacity < 0.99 || undefined} data-rowfade={panel.rows >= 0.995 ? undefined : panel.rows < 0.4 ? "clear" : "some"} style={{ ...box, ...lookStyle(mini, data.settings.theme, font), ...glassVars(data.settings.big.glass), "--accent2": skinSub(data.settings.skin), ...frame } as React.CSSProperties}
      className={`mini-panel absolute isolate border-solid border-ink ${body ? "select-text" : "pointer-events-none z-30"} ${panel.shape === "none" ? "mini-bare" : ""} ${body && card && panel.opacity >= 0.99 ? "shadow-[0_6px_14px_rgba(0,0,0,0.22)]" : ""}`}>
      {body && panel.shape === "bubble" && tail && (
        // 판과 꼬리를 한 덩어리로 그린다. 장식이라 마우스는 받지 않는다.
        <svg aria-hidden="true" width={box.width} height={box.height} className="pointer-events-none absolute top-0 left-0 -z-10 overflow-visible">
          <path d={bubblePath(box.width, box.height, panel.radius, tail, stroke / 2)} strokeLinejoin="round"
            style={{ fill: "var(--mini-ground)", stroke: "var(--mini-edge, var(--ink))", strokeWidth: stroke }} />
        </svg>
      )}
      {/* 글자 크기는 판 안쪽 전체를 함께 키우고 줄인다. 판의 자리와 크기는 그대로다. */}
      <div className="flex size-full flex-col gap-1.5 p-2.5" style={{ zoom: text.scale }}>
        <header className="flex items-center gap-1">
          <h1 ref={dateRef} className={`mr-auto min-w-0 truncate text-[15px] font-extrabold ${body ? "" : "invisible"}`} aria-label={formatDate(date)}>
            <span className="date-full" aria-hidden="true">{formatDate(date)}</span><span className="date-short" aria-hidden="true">{shortDate(date)}</span>
          </h1>
          <div className={`flex shrink-0 items-center gap-1 ${hideIn("body")}`}>
            {/* 브라우저의 작은 창은 늘 위에 떠 있어서 이 단추가 필요 없다 */}
            {shows("pin") && desktop() && (
              <button className={`mini-btn ${clearBtn} ${pinned ? (buttons.clear ? "text-accent-ink" : "bg-soft text-accent-ink") : ""}`} aria-pressed={pinned}
                aria-label="항상 위에 두기" title={pinned ? "항상 위에 두기: 켜짐" : "항상 위에 두기: 꺼짐"}
                onClick={() => setPinned(!pinned)}>{art("pin")}</button>
            )}
            {shows("expand") && (
              <button className={`mini-btn ${clearBtn}`} aria-label="큰 화면 열기" title="큰 화면 열기 (넣기와 고치기는 큰 화면에서)"
                onClick={() => { const app = desktop(); if (app) app.showMain(); else focusMain(); }}>{art("expand")}</button>
            )}
            <button className={`mini-btn ${clearBtn}`} aria-label="작은 창 닫기" title="작은 창 닫기 (큰 화면으로 돌아가기)"
              onClick={() => { const app = desktop(); if (app) app.closeMini(); else closeWebMini(); }}>{art("close")}</button>
          </div>
        </header>
        {mini.tabs.length > 1 && (
          <nav aria-label="칸 고르기" className={`flex shrink-0 gap-1 ${hideIn("body")}`}>
            {mini.tabs.map((id) => (
              <button key={id} aria-current={id === tab ? "page" : undefined} onClick={() => onTab?.(id)}
                className={`mini-tab min-h-7 flex-1 rounded-(--mini-r) text-sm ${id === tab ? tabOn : tabOff}`}>
                {TAB_NAMES[id]}
              </button>
            ))}
          </nav>
        )}
        {body && (
          <>
            {problem && <p role="alert" className="rounded-lg border border-danger px-2 py-1 text-xs font-bold text-danger">{problem}</p>}
            <div className="min-h-0 flex-1">
              {tab === "todo" && <MiniTodo data={data} date={date} />}
              {tab === "schedule" && <MiniSchedule data={data} date={date} />}
              {tab === "memo" && <MiniMemo data={data} date={date} />}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
