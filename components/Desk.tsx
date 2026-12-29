"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { assetsOf } from "@/lib/assets";
import { useAssets, useAssetVersion } from "@/lib/assetStore";
import { backgroundCss, BIG, dayStatus, inGrid } from "@/lib/big";
import { skinSub, glassMark, glassVars } from "@/lib/skin";
import { palette } from "@/lib/color";
import { addDays, formatDate, goalText, isTime, toKey, WEEKDAYS, weekday } from "@/lib/date";
import { reopen } from "@/lib/demo";
import { desktop } from "@/lib/desktop";
import { useFontFamily } from "@/lib/fontStore";
import { canvasOf } from "@/lib/mini";
import { countAll } from "@/lib/planner";
import { openMini, startPwa } from "@/lib/pwa";
import { useDraft } from "@/lib/useDraft";
import type { BigSettings } from "@/lib/types";
import { closeToast, demoNow, notify, pickDate, retrySave, SAVE_FAILED, undo, update, useMedia, useNow, useStore, type Snapshot } from "@/lib/store";
import Side from "./big/Side";
import { StickerBoard, Stickers, type Board } from "./big/Stickers";
import CustomizePanel, { type CustomView } from "./CustomizePanel";
import HistoryDialog from "./HistoryDialog";
import Icon from "./Icon";
import Notice from "./Notice";
import SettingsDialog from "./SettingsDialog";
import Sticker from "./Sticker";
import TabView from "./TabView";
import Welcome from "./Welcome";
import WidgetGrid from "./WidgetGrid";

export default function Desk() {
  const snap = useStore();
  useEffect(startPwa, []);
  if (!snap) {
    return <main className="grid min-h-dvh place-items-center text-sm" role="status">불러오는 중이에요…</main>;
  }
  return <Loaded snap={snap} />;
}

/**
 * 날짜 글자 길이가 바뀌어도 화살표와 "오늘로" 단추가 움직이지 않게 자리를 미리 잡아 둔다.
 * 움직이면 같은 자리를 계속 누를 때 다른 단추가 눌린다.
 */
function DateNav({ date, today, children }: { date: string; today: string; children: React.ReactNode }) {
  return (
    <div className="mr-auto flex items-center">
      <div className="grid whitespace-nowrap tabular-nums *:[grid-area:1/1]">{children}</div>
      <button className="icon-btn ml-1" aria-label="이전 날" onClick={() => pickDate(addDays(date, -1))}><Icon name="left" /></button>
      <button className="icon-btn" aria-label="다음 날" onClick={() => pickDate(addDays(date, 1))}><Icon name="right" /></button>
      <button className={`btn ml-1 ${date === today ? "invisible" : ""}`} onClick={() => pickDate(null)}>오늘로</button>
    </div>
  );
}

/** 가장 긴 날짜만큼 자리를 잡아 두는 보이지 않는 글자 */
const WIDEST_DATE = "12월 30일 월요일";

function WeekStrip({ date, today }: { date: string; today: string }) {
  const monday = addDays(date, -((weekday(date) + 6) % 7));
  return (
    <div className="flex min-w-0 items-center gap-0.5">
      <button className="icon-btn w-6!" aria-label="이전 주" onClick={() => pickDate(addDays(date, -7))}><Icon name="left" size={16} /></button>
      <div className="grid min-w-0 flex-1 grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => (
          <button key={d} aria-label={formatDate(d)} aria-pressed={d === date} aria-current={d === today ? "date" : undefined} onClick={() => pickDate(d)}
            className={`day flex min-h-11 min-w-8 flex-col items-center justify-center rounded-xl text-sm leading-tight font-bold tabular-nums
              ${d === date ? "bg-accent text-on-accent" : "bg-surface hover:bg-soft"} ${d === today ? "ring-2 ring-accent-ink ring-inset" : ""}`}>
            <small className="text-xs font-medium">{WEEKDAYS[weekday(d)]}</small>{Number(d.slice(8))}
          </button>
        ))}
      </div>
      <button className="icon-btn w-6!" aria-label="다음 주" onClick={() => pickDate(addDays(date, 7))}><Icon name="right" size={16} /></button>
    </div>
  );
}

function Toast({ toast }: { toast: NonNullable<Snapshot["toast"]> }) {
  useEffect(() => {
    const t = setTimeout(() => closeToast(toast.id), 8000);
    return () => clearTimeout(t);
  }, [toast.id]);
  return (
    <div role="status" className="toast pop fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-ink py-2 pr-2 pl-4 text-sm text-bg shadow-xl">
      {toast.message}
      {toast.undo && <button className="btn" onClick={undo}>되돌리기</button>}
      <button className="grid size-8 place-items-center" aria-label="알림 닫기" onClick={() => closeToast(toast.id)}><Icon name="close" size={16} /></button>
    </div>
  );
}

const saveBig = (big: BigSettings) => update((d) => ({ ...d, settings: { ...d.settings, big } }));

function Loaded({ snap }: { snap: Snapshot }) {
  const { data, toast, problem } = snap;
  const { settings } = data;
  const now = useNow();
  const today = toKey(now);
  const date = snap.picked ?? today;
  const roomy = useMedia("(min-width: 720px)");
  const wide = useMedia("(min-width: 1040px)");
  const [panel, setPanel] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [past, setPast] = useState(false);
  const [mini, setMini] = useState<HTMLElement | null>(null);
  // 큰 화면의 글꼴. 작은 창의 글꼴과는 따로 고른다.
  const fontFamily = useFontFamily(settings.font, settings.skin);
  // 큰 화면 꾸미기. 끌거나 막대를 움직이는 동안에는 화면에만 보여 주고, 손을 멈추면 저장한다.
  const [big, setBig] = useDraft(settings.big, saveBig);
  const [view, setView] = useState<CustomView>({ target: "big", tab: "skin" });
  const [picked, setPicked] = useState<string | null>(null);
  /** 작은 창을 꾸밀 때 미리 보기를 그릴 자리(가운데) */
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const assets = useAssets(assetsOf({ ...settings, big }));
  const refreshing = useAssetVersion() % 2 === 1;
  const vars = {
    ...palette(settings.theme), ...(fontFamily ? { fontFamily } : {}),
    "--btn-r": BIG.buttons[big.buttons], "--accent2": skinSub(settings.skin), "--zoom": big.scale, ...glassVars(big.glass),
    background: refreshing ? "var(--bg)" : backgroundCss(big.background),
  } as React.CSSProperties;

  // 스크롤 끝이나 창 테두리에도 테마 배경색이 이어지게 한다
  useEffect(() => {
    document.body.style.background = settings.theme.bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", settings.theme.bg);
  }, [settings.theme.bg]);

  // 앱(설치 파일)에서는 투명한 작은 창을, 브라우저에서는 브라우저의 작은 창을 연다
  const app = desktop();
  const showMini = async () => {
    if (app) {
      return app.openMini({ ...canvasOf(), pinned: settings.mini.pinned });
    }
    try {
      const body = await openMini(() => setMini(null));
      if (body) setMini(body);
      else notify("이 브라우저는 작은 창을 지원하지 않아요. 창을 좁게 줄여도 쓰기 편하게 바뀌어요.");
    } catch {
      notify("작은 창을 열지 못했어요. 한 번 더 눌러 주세요.");
    }
  };

  // 분위기는 app/globals.css가 이 표시를 보고 그린다. 글꼴을 따로 고르지 않았을 때만 분위기의 제목 글꼴을 쓴다.
  const skinMark = { "data-skin": settings.skin, "data-font": settings.font.font === "default" ? "default" : undefined, "data-glass": glassMark(big.glass) };
  const miniEditing = panel && !!app && view.target === "mini";
  /** 꾸미기 판에서 보고 있는 칸. 그림 칸이면 소품을 잡을 수 있고, 칸 칸이면 칸을 옮길 수 있다. */
  const tab = panel && !miniEditing ? view.tab : null;
  const board: Board = {
    stickers: big.stickers, editing: wide && tab === "picture", picked,
    onPick: setPicked, onChange: (stickers) => setBig({ ...big, stickers }),
  };
  const togglePanel = () => { setPanel(!panel); setPicked(null); };
  const customize = (
    <CustomizePanel data={data} wide={wide} onClose={togglePanel} view={view} onView={setView}
      big={big} onBig={setBig} picked={picked} onPick={setPicked} stage={wide ? stage : null} />
  );
  // 배경에 내 그림을 깔면 칸 밖의 글자가 그림에 묻힐 수 있어서 밑에 판을 받친다
  const plate = big.background.kind === "image" ? "plate px-3 py-2" : "";

  const demo = demoNow();

  // 첫 안내의 "첫 할 일 적기": 할 일 칸을 열고(좁은 화면에서는 탭) 적는 곳에 커서를 둔다
  const [start, setStart] = useState(0);
  const page = useRef<HTMLElement>(null);
  useEffect(() => { if (start) page.current?.querySelector<HTMLInputElement>('input[aria-label="새 할 일"]')?.focus(); }, [start]);
  const fresh = !demo && countAll(data) === 0 && !settings.hidden.includes("todo") && !miniEditing && (wide || !panel);

  const tools = (
    <div className="flex gap-1.5">
      {(wide || app) && <button className="btn" onClick={() => void showMini()} disabled={!!mini}><Icon name="window" size={16} />작은 창</button>}
      <button className={`btn ${panel ? "btn-on" : ""}`} aria-expanded={panel} onClick={togglePanel}><Icon name="brush" size={16} />꾸미기</button>
      <button className="btn" onClick={() => setDialog(true)}><Icon name="save" size={16} />저장</button>
    </div>
  );
  const extras = (
    <>
      {dialog && <SettingsDialog data={data} onClose={() => setDialog(false)} onHistory={() => { setDialog(false); setPast(true); }} />}
      {past && <HistoryDialog data={data} onClose={() => setPast(false)} />}
      {toast && <Toast key={toast.id} toast={toast} />}
      {demo === "page" && (
        // 체험 화면에서 나갈 때는 화면을 새로 연다. 그래야 예시 내용이 남지 않고 내 것이 열린다.
        <div role="note" className="solid fixed right-3 bottom-3 z-40 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-2 rounded-2xl border-2 border-accent-ink bg-surface py-2 pr-2 pl-3.5 text-[13px] shadow-xl">
          <span><b>예시 데이터로 체험 중이에요.</b> 여기서 바꾼 것은 저장되지 않아요.</span>
          <button className="btn" onClick={() => reopen("/intro")}>소개로</button>
          <button className="btn btn-main" onClick={() => reopen("/")}>내 것으로 시작하기</button>
        </div>
      )}
      {mini && createPortal(
        <div style={vars} className="flex h-dvh flex-col gap-2 bg-bg p-2 text-ink">
          <div className="flex items-center"><DateNav date={date} today={today}><strong className="pl-1">{formatDate(date)}</strong><strong className="invisible pl-1" aria-hidden="true">{WIDEST_DATE}</strong></DateNav></div>
          <TabView data={data} date={date} />
        </div>, mini)}
    </>
  );
  const alert = (
    <>
      {problem && (
        <Notice onRetry={problem === SAVE_FAILED ? retrySave : undefined}
          extra={problem === SAVE_FAILED && <button className="btn" onClick={() => setDialog(true)}>파일로 내보내기</button>}>{problem}</Notice>
      )}
      {assets.status === "failed" && (
        <Notice onRetry={assets.retry}>인터넷이 끊겨서 테마의 그림이나 글꼴을 불러오지 못했어요. 적은 내용은 그대로 있어요.</Notice>
      )}
      {fresh && <Welcome onStart={() => setStart((n) => n + 1)} />}
      {assets.status === "loading" && (
        <p role="status" className="solid pointer-events-none fixed top-3 left-1/2 z-50 -translate-x-1/2 rounded-full border-2 border-line bg-surface px-4 py-1.5 text-sm font-bold text-ink shadow-lg">테마를 불러오는 중이에요…</p>
      )}
    </>
  );

  if (!roomy) {
    return (
      <main ref={page} style={vars} {...skinMark} className="flex h-dvh min-h-[420px] flex-col gap-2 bg-bg p-2 text-ink">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
          <DateNav date={date} today={today}><h1 className="pl-1 text-base font-bold">{formatDate(date)}</h1><span className="invisible pl-1 text-base font-bold" aria-hidden="true">{WIDEST_DATE}</span></DateNav>
          {tools}
        </div>
        {alert}
        {panel
          ? <div className="min-h-0 flex-1 overflow-y-auto rounded-[20px] border-2 border-line bg-surface p-4">{customize}</div>
          : <TabView key={start} data={data} date={date} />}
        {!panel && <p className="shrink-0 text-center text-xs text-muted">{app ? "이 컴퓨터에만 저장돼요" : "이 브라우저에만 저장돼요"}</p>}
        {extras}
      </main>
    );
  }

  const side = (
    <div className="sticky top-0 z-30 h-dvh w-[320px] shrink-0 overflow-y-auto border-l-2 border-line bg-surface p-4">{customize}</div>
  );
  const note = (
    <footer className={`flex flex-wrap items-center justify-center gap-x-2 self-center text-[13px] text-muted ${plate}`}>
      {demo ? "체험 중에는 저장되지 않아요." : app ? "이 컴퓨터에만 저장돼요." : "이 브라우저에만 저장돼요."}
      <button className="min-h-8 font-bold text-accent-ink underline underline-offset-2" onClick={() => setDialog(true)}>파일로 내보내 두기</button>
      <button className="min-h-8 font-bold text-accent-ink underline underline-offset-2" onClick={() => setPast(true)}>지난 기록 보기</button>
      {/* 소개 화면은 화면을 새로 열어 간다(체험 화면과 내 화면이 섞이지 않게). */}
      <button className="min-h-8 font-bold text-accent-ink underline underline-offset-2" onClick={() => reopen("/intro")}>소개와 사용법</button>
    </footer>
  );

  // 넓은 화면: 왼쪽 옆줄(캐릭터, 목표, 달력, D-day, 단추) + 가운데 칸 묶음
  if (wide) {
    const shownIds = settings.layout.map((i) => i.id).filter((id) => inGrid({ hidden: settings.hidden, big }, id));
    return (
      <StickerBoard value={board}>
        <div style={vars} {...skinMark} className="relative isolate flex min-h-dvh items-start overflow-x-clip text-ink">
          <main ref={page} data-anchor="page" className="relative mx-auto flex w-full max-w-[1500px] min-w-0 items-start gap-3 px-4 pt-4 pb-5" style={{ zoom: big.scale }}>
            {!miniEditing && <Stickers anchor="page" front={false} />}
            <Side data={data} date={date} now={now} look={big.card} onMini={() => void showMini()} miniBusy={!!mini}
              customizing={panel} onCustomize={togglePanel} onSave={() => setDialog(true)} />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <header className={`flex flex-wrap items-center gap-x-6 gap-y-2 ${plate}`}>
                <div className="min-w-[300px] flex-1">
                  <DateNav date={date} today={today}>
                    <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{formatDate(date)}</h1>
                    <span className="invisible text-[28px] leading-tight font-extrabold tracking-tight" aria-hidden="true">{WIDEST_DATE}</span>
                  </DateNav>
                  <p className="status truncate text-sm text-muted">{dayStatus(data, date, today, now.getHours() * 60 + now.getMinutes())}</p>
                </div>
                <div className="w-[360px] max-w-full"><WeekStrip date={date} today={today} /></div>
              </header>
              {alert}
              {miniEditing
                ? <div ref={setStage} className="grid min-h-[620px] place-items-center rounded-[20px] border-2 border-dashed border-line bg-surface/60 p-4" />
                : <WidgetGrid data={data} date={date} editing={tab === "cards"} wide show={shownIds} look={big.card} />}
              {note}
            </div>
            {!miniEditing && <Stickers anchor="page" front />}
          </main>
          {panel && side}
          {extras}
        </div>
      </StickerBoard>
    );
  }

  // 중간 너비: 예전 머리글 + 두 줄 칸. 옆줄이 없으므로 달력, D-day, 계산기도 칸으로 보여 준다.
  return (
    <StickerBoard value={board}>
    <div style={vars} {...skinMark} className="relative isolate flex min-h-dvh items-start overflow-x-clip text-ink">
      <main ref={page} className="mx-auto flex w-full max-w-[1500px] min-w-0 flex-col gap-3 px-5 pt-4 pb-5">
        <header className={`flex flex-wrap items-end gap-x-6 gap-y-3 ${plate}`}>
          <div className="flex min-w-[340px] flex-1 items-end gap-3">
            <Sticker src={settings.sticker} skin={settings.skin} className="size-[72px] shrink-0" />
            <div className="min-w-0 flex-1">
              <DateNav date={date} today={today}>
                <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">{formatDate(date)}</h1>
                <span className="invisible text-[26px] leading-tight font-extrabold tracking-tight" aria-hidden="true">{WIDEST_DATE}</span>
              </DateNav>
              <input aria-label="오늘의 다짐" placeholder="오늘의 다짐을 적어 보세요" maxLength={80} value={settings.motto}
                onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, motto: e.target.value } }))}
                className="w-full max-w-md truncate rounded-md border-b border-transparent bg-transparent py-0.5 text-sm text-muted hover:border-edge" />
            </div>
          </div>
          <div className="order-last w-full"><WeekStrip date={date} today={today} /></div>
          <div className="flex flex-col items-end gap-1.5">
            {tools}
            <label className="flex items-center gap-1.5 text-[13px]">
              <span className="text-muted">목표</span>
              <input type="time" className="rounded-md bg-transparent font-bold hover:bg-soft" aria-label="목표 시각" value={settings.goalTime}
                onChange={(e) => { const v = e.target.value; if (isTime(v)) update((d) => ({ ...d, settings: { ...d.settings, goalTime: v } })); }} />
              <b className="text-accent-ink">{goalText(settings.goalTime, now.getHours() * 60 + now.getMinutes())}</b>
            </label>
          </div>
        </header>
        {alert}
        <WidgetGrid data={data} date={date} editing={false} wide={false} look={big.card}
          show={settings.layout.map((i) => i.id).filter((id) => !settings.hidden.includes(id))} />
        {note}
      </main>
      {panel && side}
      {extras}
    </div>
    </StickerBoard>
  );
}
