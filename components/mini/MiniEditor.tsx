"use client";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { palette } from "@/lib/color";
import { toKey } from "@/lib/date";
import { canvasOf, clampPanel, clampPlace, MINI, panelFromBox, snapPanel, tidyAngle, toPlace, type Box, type Turn } from "@/lib/mini";
import { prepareMiniPicture, prepareSticker } from "@/lib/miniImage";
import { designOf, emptyMini, emptyPanelLook, exportDesignText, exportText, newId, parseDesign } from "@/lib/storage";
import { notify, update, useNow } from "@/lib/store";
import type { AppData, MiniButton, MiniButtonLook, MiniDesign, MiniPanelLook, MiniSettings, MiniTab, MiniTextLook } from "@/lib/types";
import FontPicker from "../FontPicker";
import FocusPicker from "./FocusPicker";
import { TAB_NAMES } from "./MiniPanel";
import MiniStage from "./MiniStage";
import { useMiniScene } from "./useMiniScene";

/** 미리 보기에서 잡을 수 있는 것 */
type Target = { type: "main" } | { type: "panel" } | { type: "sticker"; id: string };
/** 잡고 하는 일: 옮기기, 크기 바꾸기, 기울이기 */
type Mode = "move" | "resize" | "rotate";
const NO_TURN: Turn = { rot: 0, flip: false };
const same = (a: Target | null, b: Target) =>
  !!a && a.type === b.type && (a.type !== "sticker" || a.id === (b as { id: string }).id);

const SECTIONS = [["picture", "그림"], ["panel", "판"], ["style", "글자·단추"], ["tabs", "보이는 칸"], ["presets", "내 모양"]] as const;
type SectionId = (typeof SECTIONS)[number][0];
const PANEL_SHAPES = [["card", "네모 판"], ["bubble", "말풍선"], ["none", "판 없음"]] as const;
const BUTTON_SHAPES = [["soft", "둥근 네모"], ["circle", "동그라미"], ["square", "네모"]] as const;
const BUTTON_FILLS = [["solid", "칠하기"], ["clear", "투명"]] as const;
const ICON_KINDS = [["line", "선 그림"], ["emoji", "그림 문자"]] as const;
const HIDEABLE: [MiniButton, string][] = [["pin", "항상 위에 두기"], ["expand", "큰 화면 열기"]];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="w-20 shrink-0">{label}</span>
      {children}
    </div>
  );
}
/** 여러 개 중 하나 고르기 */
function Choice<T extends string>({ options, value, onPick }: { options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void }) {
  return <>{options.map(([id, name]) => (
    <button key={id} className={`btn ${id === value ? "btn-on" : ""}`} aria-pressed={id === value} onClick={() => onPick(id)}>{name}</button>
  ))}</>;
}
/** 테마 색을 쓰거나 직접 고르기 */
function ColorPick({ name, value, fallback, onChange }: { name: string; value: string | null; fallback: string; onChange: (v: string | null) => void }) {
  return (
    <>
      <button className={`btn ${value ? "" : "btn-on"}`} aria-pressed={!value} onClick={() => onChange(null)}>테마 색</button>
      <label className={`btn gap-2 ${value ? "btn-on" : ""}`}>
        직접 고르기
        <input type="color" aria-label={`${name} 직접 고르기`} className="size-6 cursor-pointer rounded border border-line bg-transparent p-0"
          value={value ?? fallback} onChange={(e) => onChange(e.target.value)} />
      </label>
    </>
  );
}

const KEY_STEP: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * 작은 창 꾸미기. 꾸미기 판 안에 들어간다. 미리 보기에서 그림과 판을 끌어 옮기고 크기를 바꾸며, 그 옆에서 소품과 판 모양을 고른다.
 * stage가 있으면 미리 보기를 그 자리(큰 화면의 가운데)에 그리고, 없으면(좁은 창) 고르는 곳 위에 함께 그린다.
 * 미리 보기는 진짜 작은 창과 같은 부품(MiniStage)으로 그려서 보이는 그대로 저장된다.
 * 고치는 동안은 draft에만 담아 두고, 손을 멈추면 잠시 뒤 한 번에 저장한다.
 */
export default function MiniEditor({ data, stage }: { data: AppData; stage: HTMLElement | null }) {
  const characterFile = useRef<HTMLInputElement>(null);
  const stickerFile = useRef<HTMLInputElement>(null);
  const designFile = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<SectionId>("picture");
  const [presetName, setPresetName] = useState("");
  const [message, setMessage] = useState("");
  const { settings } = data;
  const today = toKey(useNow());
  const [draft, setDraft] = useState<MiniSettings>(settings.mini);
  const [picked, setPicked] = useState<Target | null>(null);
  const unsaved = useRef(false);
  const gesture = useRef<{ target: Target; mode: Mode; x: number; y: number; box: Box; rot: number; center: { x: number; y: number } } | null>(null);

  const view = useMiniScene(draft);
  const { scene } = view;
  const win = { width: scene.width, height: scene.height };
  const canvas = canvasOf();
  // 캐릭터는 사용자가 그림을 넣었을 때만 있다. 사진 카드는 창을 가득 채우므로 옮기지 않고, 배경 없는 그림만 옮길 수 있다.
  const mainMovable = !!view.image && view.kind === "cutout";

  /** "항상 위"는 작은 창에서 바꾸는 값이라 저장된 것을 그대로 둔다 */
  const save = (next: MiniSettings) => {
    unsaved.current = false;
    update((d) => ({ ...d, settings: { ...d.settings, mini: { ...next, pinned: d.settings.mini.pinned } } }));
  };
  const change = (fn: (m: MiniSettings) => MiniSettings) => { unsaved.current = true; setDraft(fn); };
  useEffect(() => {
    if (!unsaved.current) return;
    const timer = setTimeout(() => save(draft), 250);
    return () => clearTimeout(timer);
  }, [draft]);
  // 꾸미기 판을 닫거나 큰 화면 꾸미기로 넘어갈 때, 아직 저장하지 않은 것을 저장한다
  const latest = useRef(draft);
  useEffect(() => { latest.current = draft; }, [draft]);
  useEffect(() => () => { if (unsaved.current) save(latest.current); }, []);

  /* ---------- 자리와 크기, 기울기 ---------- */

  const boxOf = (t: Target): Box =>
    t.type === "panel" ? scene.panel : t.type === "main" ? scene.character : scene.stickers.find((s) => s.id === t.id)?.box ?? scene.character;
  const ratioOf = (t: Target) => (t.type === "sticker" ? draft.stickers.find((s) => s.id === t.id)?.ratio ?? 1 : view.ratio);
  const turnOf = (t: Target): Turn =>
    (t.type === "panel" ? NO_TURN : t.type === "main" ? scene.characterTurn : scene.stickers.find((s) => s.id === t.id) ?? NO_TURN);

  /** 화면 점(px)으로 받은 새 자리를 비율로 바꿔 담는다. 사라지거나 너무 작아지지 않게 다듬는다. 기울기와 뒤집기는 그대로 둔다. */
  const put = (t: Target, box: Box) => change((m) => {
    if (t.type === "panel") return { ...m, panel: { ...m.panel, box: clampPanel(panelFromBox(box, win)) } };
    const spot = clampPlace(toPlace(box, win), ratioOf(t), win);
    if (t.type === "main") return { ...m, place: { ...NO_TURN, ...m.place, ...spot } };
    return { ...m, stickers: m.stickers.map((s) => (s.id === t.id ? { ...s, ...spot } : s)) };
  });
  /** 기울기나 뒤집기를 바꾼다. 캐릭터를 아직 옮긴 적이 없으면 지금 자리를 그대로 적어 둔다. */
  const turn = (t: Target, patch: Partial<Turn>) => change((m) => {
    if (t.type === "panel") return m;
    if (t.type === "main") return { ...m, place: { ...NO_TURN, ...clampPlace(toPlace(scene.character, win), view.ratio, win), ...m.place, ...patch } };
    return { ...m, stickers: m.stickers.map((s) => (s.id === t.id ? { ...s, ...patch } : s)) };
  });
  const resized = (t: Target, box: Box, dx: number, dy: number): Box => (t.type === "panel"
    ? { ...box, width: box.width + dx, height: box.height + dy }
    : { ...box, width: Math.max(24, box.width + dx), height: 0 });

  const grab = (t: Target, mode: Mode) => (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setPicked(t);
    // 기울일 때는 그림 가운데를 축으로 삼는다. 손잡이의 부모(그림 틀)에서 가운데를 구한다.
    const frame = (mode === "move" ? e.currentTarget : e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect();
    gesture.current = {
      target: t, mode, x: e.clientX, y: e.clientY, box: boxOf(t), rot: turnOf(t).rot,
      center: { x: frame.left + frame.width / 2, y: frame.top + frame.height / 2 },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const drag = (e: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.mode === "rotate") {
      // 손잡이는 그림 위쪽에 있으므로, 가운데에서 마우스로 가는 방향에 90도를 더하면 기울기다
      const deg = (Math.atan2(e.clientY - g.center.y, e.clientX - g.center.x) * 180) / Math.PI + 90;
      turn(g.target, { rot: tidyAngle(deg, true) });
      return;
    }
    if (g.mode === "resize") {
      if (g.target.type === "panel") { put(g.target, snapPanel(resized(g.target, g.box, dx, dy), win)); return; } // 판은 가장자리에 딱 붙는다
      // 기울인 그림은 손잡이도 함께 돌아가 있다. 그림의 가로 방향으로 끈 만큼만 키운다. 가운데는 그대로 둔다.
      const rad = (g.rot * Math.PI) / 180;
      const along = dx * Math.cos(rad) + dy * Math.sin(rad);
      const width = Math.max(24, g.box.width + along * 2);
      const height = width / ratioOf(g.target);
      put(g.target, { left: g.box.left + (g.box.width - width) / 2, top: g.box.top + (g.box.height - height) / 2, width, height });
      return;
    }
    const moved = { ...g.box, left: g.box.left + dx, top: g.box.top + dy };
    if (g.target.type !== "panel") { put(g.target, moved); return; }
    // 옮길 때는 크기를 지킨 채 가장 가까운 가장자리에만 붙인다
    const snapped = snapPanel(moved, win);
    put(g.target, { ...moved, left: snapped.left === 0 ? 0 : snapped.left + snapped.width === win.width ? win.width - moved.width : moved.left,
      top: snapped.top === 0 ? 0 : snapped.top + snapped.height === win.height ? win.height - moved.height : moved.top });
  };
  const drop = () => { gesture.current = null; };
  const onKey = (t: Target) => (e: KeyboardEvent<HTMLElement>) => {
    const box = boxOf(t);
    const far = e.shiftKey ? 5 : 1;
    if (KEY_STEP[e.key]) {
      const [x, y] = KEY_STEP[e.key];
      put(t, { ...box, left: box.left + x * far * win.width * 0.01, top: box.top + y * far * win.height * 0.01 });
    } else if (e.key === "+" || e.key === "=") put(t, resized(t, box, box.width * 0.05, box.height * 0.05));
    else if (e.key === "-") put(t, resized(t, box, -box.width * 0.05, -box.height * 0.05));
    else if (e.key === "[" && t.type !== "panel") turn(t, { rot: tidyAngle(turnOf(t).rot - 5 * far) });
    else if (e.key === "]" && t.type !== "panel") turn(t, { rot: tidyAngle(turnOf(t).rot + 5 * far) });
    else if ((e.key === "Delete" || e.key === "Backspace") && t.type === "sticker") removeSticker(t.id);
    else return;
    e.preventDefault();
  };
  /** 소품끼리의 순서. 뒤에 있는 것부터 적혀 있으므로, 앞으로 보내려면 목록에서 뒤로 옮긴다. */
  const reorder = (id: string, step: -1 | 1) => change((m) => {
    const list = [...m.stickers];
    const at = list.findIndex((x) => x.id === id);
    const to = at + step;
    if (at < 0 || to < 0 || to >= list.length) return m;
    [list[at], list[to]] = [list[to], list[at]];
    return { ...m, stickers: list };
  });

  /* ---------- 그림 ---------- */

  /** 작은 창의 그림만 바꾼다. 큰 화면의 그림은 건드리지 않는다. */
  const changeCharacter = async (f: File | undefined) => {
    if (!f) return;
    try {
      const made = await prepareMiniPicture(f);
      change((m) => ({ ...m, ...made, place: null, front: false, focusX: MINI.defaultFocus.x, focusY: MINI.defaultFocus.y }));
      setPicked(null);
    } catch { notify("그림 파일을 열지 못했어요."); }
  };
  const addStickers = async (files: FileList | null) => {
    const room = MINI.sticker.max - draft.stickers.length;
    const chosen = [...(files ?? [])].slice(0, Math.max(0, room));
    if (files && files.length > chosen.length) notify(`소품은 ${MINI.sticker.max}개까지 넣을 수 있어요.`);
    for (const [i, f] of chosen.entries()) {
      try {
        const made = await prepareSticker(f);
        const id = newId();
        // 새 소품은 위젯 오른쪽 위 모서리에 걸쳐서, 조금씩 어긋나게 놓는다
        const place = clampPlace({ x: 0.78 - i * 0.12, y: -0.16 + i * 0.05, w: MINI.sticker.startW }, made.ratio, win);
        change((m) => ({ ...m, stickers: [...m.stickers, { id, ...made, ...NO_TURN, ...place, front: true }] }));
        setPicked({ type: "sticker", id });
      } catch { notify("그림 파일을 열지 못했어요."); }
    }
  };
  const removeSticker = (id: string) => {
    change((m) => ({ ...m, stickers: m.stickers.filter((s) => s.id !== id) }));
    setPicked(null);
  };
  const setLook = (patch: Partial<MiniPanelLook>) => change((m) => ({ ...m, panel: { ...m.panel, ...patch } }));
  const setText = (patch: Partial<MiniTextLook>) => change((m) => ({ ...m, text: { ...m.text, ...patch } }));
  const setButtons = (patch: Partial<MiniButtonLook>) => change((m) => ({ ...m, buttons: { ...m.buttons, ...patch } }));

  /* ---------- 보이는 칸 ---------- */

  // 보이는 칸을 순서대로, 그 뒤에 숨긴 칸을 놓는다
  const tabOrder: MiniTab[] = [...draft.tabs, ...(MINI.tabs as MiniTab[]).filter((t) => !draft.tabs.includes(t))];
  const moveTab = (id: MiniTab, step: -1 | 1) => change((m) => {
    const tabs = [...m.tabs];
    const at = tabs.indexOf(id);
    const to = at + step;
    if (at < 0 || to < 0 || to >= tabs.length) return m;
    [tabs[at], tabs[to]] = [tabs[to], tabs[at]];
    return { ...m, tabs };
  });

  /* ---------- 내 모양 ---------- */

  const applyDesign = (design: MiniDesign, said: string) => {
    change((m) => ({ ...design, pinned: m.pinned }));
    setPicked(null);
    setMessage(said);
  };
  const savePreset = (e: FormEvent) => {
    e.preventDefault();
    const name = presetName.trim() || `내 모양 ${settings.miniPresets.length + 1}`;
    const preset = { id: newId(), name, design: designOf(draft) };
    const next = { ...data, settings: { ...settings, mini: draft, miniPresets: [...settings.miniPresets, preset] } };
    // 그림이 함께 저장되므로 저장 공간을 넘기 전에 미리 막는다
    if (exportText(next).length > MINI.presets.maxChars) {
      setMessage("저장 공간이 모자라요. 저장해 둔 모양을 지우거나 그림 수를 줄여 주세요.");
      return;
    }
    update((d) => ({ ...d, settings: { ...d.settings, miniPresets: [...d.settings.miniPresets, preset] } }));
    setPresetName("");
    setMessage(`'${name}' 모양을 저장했어요`);
  };
  const exportDesign = () => {
    const url = URL.createObjectURL(new Blob([exportDesignText(designOf(draft))], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `데스크메이트-작은창-모양-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importDesign = async (f: File | undefined) => {
    if (!f) return;
    try { applyDesign(parseDesign(await f.text()), "파일의 모양으로 바꿨어요"); } catch (e) { setMessage((e as Error).message); }
  };

  const look = draft.panel;
  const bare = look.shape === "none";
  const pickedBox = picked ? boxOf(picked) : null;
  const targets: { target: Target; name: string }[] = [
    ...(mainMovable ? [{ target: { type: "main" } as Target, name: "캐릭터 그림" }] : []),
    ...scene.stickers.filter((s) => !s.front).map((s) => ({ target: { type: "sticker", id: s.id } as Target, name: "소품" })),
    { target: { type: "panel" }, name: "할 일 판" },
    ...scene.stickers.filter((s) => s.front).map((s) => ({ target: { type: "sticker", id: s.id } as Target, name: "소품" })),
  ];

  const preview = (
        <div className="flex flex-col items-center gap-2 text-sm text-ink">
          <h3 className="font-bold">작은 창 미리 보기</h3>
          {/* 실제 창과 같은 크기. 가운데 점선이 위젯이고, 그 둘레는 걸쳐 놓을 수 있는 여유 공간이다. */}
          <div role="group" aria-label="작은 창 미리 보기" onPointerDown={() => setPicked(null)}
            className="relative overflow-hidden rounded-2xl bg-[linear-gradient(#9cc9ef,#d6e9f7_65%,#e6f1dd)]" style={{ width: canvas.width, height: canvas.height }}>
            <div className="absolute" style={{ left: canvas.margin, top: canvas.margin, ...win }}>
              <div inert className="absolute inset-0 select-none" style={{ ...palette(settings.theme), "--btn-r": "10px" } as React.CSSProperties}>
                <MiniStage data={data} mini={draft} view={view} date={today} />
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 rounded-sm outline-1 outline-[#2f6fd0]/70 outline-dashed" />
              {targets.map(({ target, name }) => {
                const on = same(picked, target);
                const turns = target.type !== "panel";
                return (
                  <div key={target.type === "sticker" ? target.id : target.type} role="button" tabIndex={0} aria-pressed={on}
                    aria-label={`${name}. 끌어서 옮기고, 화살표 키로 옮기고, 더하기 빼기 키로 크기를 바꿔요.${turns ? " 대괄호 키로 기울여요." : ""}`}
                    style={{ ...boxOf(target), transform: turns ? `rotate(${turnOf(target).rot}deg)` : undefined }}
                    onPointerDown={grab(target, "move")} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}
                    onKeyDown={onKey(target)} onFocus={() => setPicked(target)}
                    className={`absolute cursor-move touch-none rounded-md outline-offset-2 ${on ? "z-50 outline-2 outline-accent-ink" : "z-40 outline-1 outline-transparent hover:outline-accent-ink/60"} outline-dashed`}>
                    {on && (
                      <span aria-hidden="true" title="크기 바꾸기" onPointerDown={grab(target, "resize")} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}
                        className="absolute -right-2.5 -bottom-2.5 size-5 cursor-nwse-resize rounded-full border-2 border-accent-ink bg-white shadow" />
                    )}
                    {on && turns && (
                      <span aria-hidden="true" title="기울이기" onPointerDown={grab(target, "rotate")} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}
                        className="absolute -top-7 left-1/2 grid size-5 -translate-x-1/2 cursor-grab place-items-center rounded-full border-2 border-accent-ink bg-accent-ink text-[11px] leading-none text-white shadow active:cursor-grabbing">↻</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <p className="max-w-[440px] text-center text-[13px] text-muted">파란 점선 안이 위젯이에요. 그림과 소품은 점선 밖까지 걸쳐 놓을 수 있어요. 동그란 손잡이로 크기를, 위쪽 ↻ 손잡이로 기울기를 바꿔요.</p>
        </div>
  );

  return (
    <>
      {stage ? createPortal(preview, stage) : <div className="-mx-2 overflow-x-auto">{preview}</div>}
        {/* ---------- 고르는 곳 ---------- */}
        <div className="flex flex-col gap-4">
          <div role="tablist" aria-label="꾸밀 것" className="flex flex-wrap gap-1">
            {SECTIONS.map(([id, name]) => (
              <button key={id} role="tab" aria-selected={id === section} className={`btn ${id === section ? "btn-on" : ""}`} onClick={() => setSection(id)}>{name}</button>
            ))}
          </div>

          {section === "picture" && (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="font-bold">캐릭터 그림</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn" onClick={() => characterFile.current?.click()}>{view.image ? "그림 바꾸기" : "그림 고르기"}</button>
                  {view.image && <button className="btn" onClick={() => { change((m) => ({ ...m, image: null, kind: "cutout", place: null, front: false })); setPicked(null); }}>그림 빼기</button>}
                  {mainMovable && (draft.place || draft.front) && <button className="btn" onClick={() => change((m) => ({ ...m, place: null, front: false }))}>알아서 놓기</button>}
                  <input ref={characterFile} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" aria-label="작은 창 캐릭터 그림 파일"
                    onChange={(e) => { void changeCharacter(e.target.files?.[0]); e.target.value = ""; }} />
                </div>
                {view.image && (
                  <div role="group" aria-label="그림 종류" className="flex gap-1.5">
                    <button className={`btn flex-1 ${view.kind === "cutout" ? "btn-on" : ""}`} aria-pressed={view.kind === "cutout"}
                      onClick={() => change((m) => ({ ...m, kind: "cutout" }))}>캐릭터만</button>
                    <button className={`btn flex-1 ${view.kind === "photo" ? "btn-on" : ""}`} aria-pressed={view.kind === "photo"}
                      onClick={() => { change((m) => ({ ...m, kind: "photo" })); setPicked(null); }}>사진 카드</button>
                  </div>
                )}
                {view.image && view.kind === "photo" && draft.image
                  && <FocusPicker mini={draft} onChange={(focus) => change((m) => ({ ...m, ...focus }))} />}
                <p className="text-[13px] text-muted">{view.image ? "큰 화면의 그림과는 따로예요. 여기서 바꿔도 큰 화면은 그대로예요." : "작은 창에는 처음에 캐릭터가 없어요. 그림을 넣으면 나타나고, 끌어서 자리를 옮길 수 있어요. 큰 화면의 그림과는 따로예요."}</p>
              </section>

              <section className="flex flex-col gap-2">
                <h3 className="font-bold">소품 <span className="font-normal text-muted">{draft.stickers.length}/{MINI.sticker.max}</span></h3>
                {draft.stickers.length > 1 && <p className="text-[13px] text-muted">목록의 아래쪽 소품이 위에 겹쳐 보여요.</p>}
                <div>
                  <button className="btn" disabled={draft.stickers.length >= MINI.sticker.max} onClick={() => stickerFile.current?.click()}>소품 그림 넣기</button>
                  <input ref={stickerFile} type="file" hidden multiple accept="image/png,image/jpeg,image/webp,image/gif" aria-label="소품 그림 파일"
                    onChange={(e) => { void addStickers(e.target.files); e.target.value = ""; }} />
                </div>
                {!!draft.stickers.length && (
                  <ul className="flex flex-col gap-1.5">
                    {draft.stickers.map((s, i) => {
                      const target: Target = { type: "sticker", id: s.id };
                      return (
                        <li key={s.id} className={`flex items-center gap-2 rounded-xl border p-1.5 ${same(picked, target) ? "border-accent-ink bg-soft" : "border-line"}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- 이 컴퓨터에 저장된 그림이라 최적화 서버를 쓰지 않는다 */}
                          <img src={s.image} alt="" className="size-9 shrink-0 rounded-md object-contain" />
                          <button className="mr-auto text-left text-[13px] font-bold underline-offset-2 hover:underline" onClick={() => setPicked(target)}>소품 {i + 1}</button>
                          <button className="btn" aria-label={`소품 ${i + 1} 한 칸 뒤로`} title="다른 소품보다 뒤로" disabled={i === 0} onClick={() => reorder(s.id, -1)}>뒤로</button>
                          <button className="btn" aria-label={`소품 ${i + 1} 한 칸 앞으로`} title="다른 소품보다 앞으로" disabled={i === draft.stickers.length - 1} onClick={() => reorder(s.id, 1)}>앞으로</button>
                          <button className="btn" aria-pressed={s.front} title="판 앞에 둘지 뒤에 둘지"
                            onClick={() => change((m) => ({ ...m, stickers: m.stickers.map((x) => (x.id === s.id ? { ...x, front: !x.front } : x)) }))}>
                            {s.front ? "판 앞" : "판 뒤"}
                          </button>
                          <button className="btn" aria-label={`소품 ${i + 1} 지우기`} onClick={() => removeSticker(s.id)}>지우기</button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {picked && picked.type !== "panel" && pickedBox && (
                <section className="flex flex-col gap-2 rounded-xl bg-soft p-3">
                  <h3 className="font-bold">고른 그림: {picked.type === "main" ? "캐릭터" : `소품 ${draft.stickers.findIndex((x) => x.id === picked.id) + 1}`}</h3>
                  <label className="flex items-center gap-2">
                    <span className="w-14 shrink-0">크기</span>
                    <input type="range" className="flex-1" min={MINI.picture.minW} max={MINI.picture.maxW} step={0.01} value={pickedBox.width / win.width}
                      onChange={(e) => {
                        // 가운데를 그대로 둔 채 키우고 줄인다
                        const width = Number(e.target.value) * win.width;
                        const height = width / ratioOf(picked);
                        put(picked, { left: pickedBox.left + (pickedBox.width - width) / 2, top: pickedBox.top + (pickedBox.height - height) / 2, width, height });
                      }} />
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="w-14 shrink-0">기울기</span>
                    <input type="range" className="flex-1" min={-180} max={180} step={1} value={turnOf(picked).rot}
                      aria-valuetext={`${turnOf(picked).rot}도`} onChange={(e) => turn(picked, { rot: tidyAngle(Number(e.target.value)) })} />
                    <span className="w-10 text-right text-[13px] text-muted tabular-nums">{turnOf(picked).rot}°</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button className="btn" aria-pressed={turnOf(picked).flip} onClick={() => turn(picked, { flip: !turnOf(picked).flip })}>좌우 뒤집기</button>
                    <button className="btn" disabled={!turnOf(picked).rot} onClick={() => turn(picked, { rot: 0 })}>똑바로 세우기</button>
                    {picked.type === "main" && (
                      <button className="btn" aria-pressed={draft.front} title="캐릭터를 판 앞에 둘지 뒤에 둘지" onClick={() => change((m) => ({ ...m, front: !m.front }))}>
                        {draft.front ? "판 앞" : "판 뒤"}
                      </button>
                    )}
                  </div>
                </section>
              )}
            </>
          )}

          {section === "panel" && (
            <section className="flex flex-col gap-2.5">
              <h3 className="font-bold">할 일 판</h3>
              <Row label="모양">
                <Choice options={PANEL_SHAPES} value={look.shape} onPick={(shape) => setLook({ shape })} />
              </Row>
              <Row label="색">
                <ColorPick name="판 색" value={look.color} fallback="#ffffff" onChange={(color) => setLook({ color })} />
              </Row>
              <label className="flex items-center gap-2">
                <span className="w-20 shrink-0">비치는 정도</span>
                <input type="range" className="flex-1" min={MINI.panel.opacityMin} max={1} step={0.02} value={look.opacity} disabled={bare}
                  aria-valuetext={`불투명 ${Math.round(look.opacity * 100)}%`} onChange={(e) => setLook({ opacity: Number(e.target.value) })} />
                <span className="w-12 text-right text-[13px] text-muted tabular-nums">{Math.round((1 - look.opacity) * 100)}%</span>
              </label>
              <label className="flex items-center gap-2">
                <span className="w-20 shrink-0">줄 바탕 비침</span>
                <input type="range" className="flex-1" min={0} max={1} step={0.02} value={look.rows}
                  aria-valuetext={`줄 바탕 불투명 ${Math.round(look.rows * 100)}%`} onChange={(e) => setLook({ rows: Number(e.target.value) })} />
                <span className="w-12 text-right text-[13px] text-muted tabular-nums">{Math.round((1 - look.rows) * 100)}%</span>
              </label>
              <label className="flex items-center gap-2">
                <span className="w-20 shrink-0">모서리</span>
                <input type="range" className="flex-1" min={0} max={MINI.panel.radiusMax} step={1} value={look.radius} disabled={bare}
                  aria-valuetext={`둥글기 ${look.radius}`} onChange={(e) => setLook({ radius: Number(e.target.value) })} />
                <span className="w-12 text-right text-[13px] text-muted tabular-nums">{look.radius}</span>
              </label>
              <label className="flex min-h-8 items-center gap-2">
                <input type="checkbox" className="check" checked={look.border} disabled={bare} onChange={(e) => setLook({ border: e.target.checked })} />
                테두리 보이기
              </label>
              <p className="text-[13px] text-muted">
                {bare ? "판 없이 글자와 할 일 칸만 보여요. 판 색은 할 일 칸의 색으로 쓰여요."
                  : `글자가 읽히도록 판은 ${Math.round((1 - MINI.panel.opacityMin) * 100)}%까지만 비치고, 글자색은 판 색에 맞춰 알아서 바뀌어요.`}
                {" 줄 바탕 비침은 할 일·일정·메모 줄의 흰 바탕을 비치게 해요. 100%면 줄 바탕이 사라지고 글자만 남아요."}
                {look.shape === "bubble" && " 말풍선의 꼬리는 캐릭터 쪽을 향해요."}
              </p>
              <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
                <button className="btn" onClick={() => { change((m) => ({ ...m, place: null, front: false, panel: { ...m.panel, box: null } })); setPicked(null); }}>캐릭터와 판을 처음 자리로</button>
                <button className="btn" onClick={() => change((m) => ({ ...m, panel: { ...emptyPanelLook(), box: m.panel.box } }))}>판 모양 처음으로</button>
                <button className="btn" onClick={() => change((m) => ({ ...m, panel: { ...m.panel, box: { x: 0, y: 0, w: 1, h: 1 } } }))}>판을 창에 가득 채우기</button>
              </div>
            </section>
          )}

          {section === "style" && (
            <>
              <section className="flex flex-col gap-2.5">
                <h3 className="font-bold">글자</h3>
                <FontPicker label="작은 창 글꼴" skin={settings.skin} value={draft.text} onChange={(font) => setText(font)}
                  usedElsewhere={[settings.font.custom?.id, ...settings.miniPresets.map((p) => p.design.text.custom?.id)].filter((id): id is string => !!id)} />
                <label className="flex items-center gap-2">
                  <span className="w-20 shrink-0">크기</span>
                  <input type="range" className="flex-1" min={MINI.text.scaleMin} max={MINI.text.scaleMax} step={0.05} value={draft.text.scale}
                    aria-valuetext={`${Math.round(draft.text.scale * 100)}%`} onChange={(e) => setText({ scale: Number(e.target.value) })} />
                  <span className="w-12 text-right text-[13px] text-muted tabular-nums">{Math.round(draft.text.scale * 100)}%</span>
                </label>
                <Row label="색">
                  <ColorPick name="글자색" value={draft.text.color} fallback={settings.theme.text} onChange={(color) => setText({ color })} />
                </Row>
                <p className="text-[13px] text-muted">글꼴 파일(ttf, otf, woff, woff2)을 넣으면 작은 창의 글자가 그 글꼴로 바뀌어요. 큰 화면의 글꼴과는 따로예요. 글꼴 파일은 이 컴퓨터에만 보관되고, 백업 파일과 모양 파일에는 들어가지 않아요. 쓰려는 글꼴이 써도 되는 것인지 확인해 주세요. 읽기 어려운 글자색은 읽히는 색으로 알아서 고쳐져요.</p>
              </section>
              <section className="flex flex-col gap-2.5">
                <h3 className="font-bold">단추</h3>
                <Row label="모양">
                  <Choice options={BUTTON_SHAPES} value={draft.buttons.shape} onPick={(shape) => setButtons({ shape })} />
                </Row>
                <Row label="색">
                  <ColorPick name="단추 색" value={draft.buttons.color} fallback={settings.theme.accent} onChange={(color) => setButtons({ color })} />
                </Row>
                <Row label="바탕">
                  <Choice options={BUTTON_FILLS} value={draft.buttons.clear ? "clear" : "solid"} onPick={(fill) => setButtons({ clear: fill === "clear" })} />
                </Row>
                <Row label="그림">
                  <Choice options={ICON_KINDS} value={draft.buttons.icons} onPick={(icons) => setButtons({ icons })} />
                </Row>
                <Row label="보일 단추">
                  {HIDEABLE.map(([id, name]) => (
                    <label key={id} className="flex min-h-8 items-center gap-1.5">
                      <input type="checkbox" className="check" checked={!draft.buttons.hidden.includes(id)}
                        onChange={(e) => setButtons({ hidden: e.target.checked ? draft.buttons.hidden.filter((b) => b !== id) : [...draft.buttons.hidden, id] })} />
                      {name}
                    </label>
                  ))}
                </Row>
                <p className="text-[13px] text-muted">바탕을 투명으로 하면 단추가 그림이나 배경에 섞여 보여요. 고른 칸은 굵은 글씨와 밑줄로, 체크한 칸은 체크 표시로 알 수 있어요. 닫기 단추는 늘 보여요. 단추 모양과 색은 칸 고르기와 체크 칸에도 함께 쓰여요.</p>
              </section>
            </>
          )}

          {section === "tabs" && (
            <section className="flex flex-col gap-2">
              <h3 className="font-bold">보이는 칸과 순서</h3>
              <ul className="flex flex-col gap-1.5">
                {tabOrder.map((id) => {
                  const at = draft.tabs.indexOf(id);
                  const shown = at >= 0;
                  return (
                    <li key={id} className="flex items-center gap-2 rounded-xl border border-line p-1.5 pl-2.5">
                      <label className="mr-auto flex min-h-8 items-center gap-2">
                        <input type="checkbox" className="check" checked={shown} disabled={shown && draft.tabs.length === 1}
                          onChange={(e) => change((m) => ({ ...m, tabs: e.target.checked ? [...m.tabs, id] : m.tabs.filter((t) => t !== id) }))} />
                        {TAB_NAMES[id]}
                      </label>
                      <button className="btn" aria-label={`${TAB_NAMES[id]} 앞으로`} disabled={!shown || at === 0} onClick={() => moveTab(id, -1)}>앞으로</button>
                      <button className="btn" aria-label={`${TAB_NAMES[id]} 뒤로`} disabled={!shown || at === draft.tabs.length - 1} onClick={() => moveTab(id, 1)}>뒤로</button>
                    </li>
                  );
                })}
              </ul>
              <p className="text-[13px] text-muted">맨 앞의 칸이 작은 창을 열었을 때 먼저 보여요. 칸을 하나만 남기면 칸 고르기 단추가 사라져서 더 넓게 볼 수 있어요.</p>
            </section>
          )}

          {section === "presets" && (
            <>
              <section className="flex flex-col gap-2">
                <h3 className="font-bold">내 모양 <span className="font-normal text-muted">{settings.miniPresets.length}/{MINI.presets.max}</span></h3>
                <form className="flex gap-1.5" onSubmit={savePreset}>
                  <input className="field flex-1" aria-label="모양 이름" placeholder="이름 (예: 공부할 때)" maxLength={30} value={presetName} onChange={(e) => setPresetName(e.target.value)} />
                  <button className="btn btn-main" type="submit" disabled={settings.miniPresets.length >= MINI.presets.max}>지금 모양 저장</button>
                </form>
                {!settings.miniPresets.length && <p className="text-[13px] text-muted">지금 꾸민 모양에 이름을 붙여 저장해 두면 나중에 바꿔 쓸 수 있어요.</p>}
                <ul className="flex flex-col gap-1.5">
                  {settings.miniPresets.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl border border-line p-1.5 pl-2.5">
                      <span className="mr-auto min-w-0 truncate font-bold">{p.name}</span>
                      <button className="btn" aria-label={`${p.name} 쓰기`} onClick={() => applyDesign(p.design, `'${p.name}' 모양으로 바꿨어요`)}>쓰기</button>
                      <button className="btn" aria-label={`${p.name} 지우기`}
                        onClick={() => update((d) => ({ ...d, settings: { ...d.settings, miniPresets: d.settings.miniPresets.filter((x) => x.id !== p.id) } }))}>지우기</button>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="flex flex-col gap-2">
                <h3 className="font-bold">파일로 나누기</h3>
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn" onClick={exportDesign}>지금 모양 내보내기</button>
                  <button className="btn" onClick={() => designFile.current?.click()}>모양 파일 불러오기</button>
                  <input ref={designFile} type="file" hidden accept=".json,application/json" aria-label="모양 파일"
                    onChange={(e) => { void importDesign(e.target.files?.[0]); e.target.value = ""; }} />
                </div>
                {message && <p role="status" className="text-[13px] font-bold text-accent-ink">{message}</p>}
                <p className="text-[13px] text-muted">내보낸 파일에는 꾸민 모양과 그림만 들어 있어요. 할 일, 일정, 메모는 들어가지 않아요. 친구가 이 파일을 불러오면 같은 모양이 돼요.</p>
                <button className="btn self-start" onClick={() => applyDesign(designOf(emptyMini()), "처음 모양으로 되돌렸어요")}>전부 처음 모양으로</button>
              </section>
            </>
          )}
        </div>
    </>
  );
}
