"use client";
import { useRef, useState } from "react";
import { BIG, hasRoom, inGrid, restyle, shiftSide, SIDE_ALLOWED, styleOf, unstyle } from "@/lib/big";
import { fixText, isReadable } from "@/lib/color";
import { desktop } from "@/lib/desktop";
import { defaultLayout, readingOrder, shiftOrder, tidy, WIDGET_IDS, WIDGETS } from "@/lib/layout";
import { tidyAngle } from "@/lib/mini";
import { prepareBackground, prepareHeaderSticker, prepareSticker } from "@/lib/miniImage";
import { resetSkin, SKINS, skinTheme, switchSkin } from "@/lib/skin";
import { exportLookText, freshLook, fontsInUse, lookOf, newId, parseLook, THEMES } from "@/lib/storage";
import { notify, update } from "@/lib/store";
import type { AppData, BigLook, BigSettings, BigSticker, CardSpot, CardStyle, Settings, Theme, WidgetId } from "@/lib/types";
import FontPicker from "./FontPicker";
import Icon from "./Icon";
import MiniEditor from "./mini/MiniEditor";
import Sticker from "./Sticker";

/** 꾸미기 판에서 지금 보고 있는 곳. 이 값에 따라 화면 쪽에서 칸을 옮기게 하거나 소품을 잡게 한다. */
export type CustomTab = "skin" | "picture" | "cards" | "style" | "presets";
export interface CustomView { target: "big" | "mini"; tab: CustomTab }
const TABS: [CustomTab, string][] = [["skin", "분위기"], ["picture", "그림"], ["cards", "칸"], ["style", "글자·단추"], ["presets", "내 모양"]];

const COLORS = [["accent", "포인트"], ["bg", "배경"], ["text", "글자"]] as const;
const BACKGROUNDS = [["color", "색"], ["pattern", "무늬"], ["image", "내 그림"]] as const;
const SHAPES = [["card", "네모"], ["bubble", "말풍선"], ["glass", "비치는 판"]] as const;
const BUTTONS = [["soft", "둥근 네모"], ["round", "알약"], ["square", "네모"]] as const;
const IMAGES = "image/png,image/webp,image/jpeg,image/gif";
const FULL = "저장 공간이 모자라요. 소품이나 저장해 둔 모양을 지운 뒤 다시 넣어 주세요.";

const setSettings = (patch: Partial<Settings>, undo?: string) =>
  update((d) => ({ ...d, settings: { ...d.settings, ...patch } }), undo);

/** 여러 개 중 하나 고르기 */
function Choice<T extends string>({ options, value, onPick }: { options: readonly (readonly [T, string])[]; value: T | null; onPick: (v: T) => void }) {
  return <>{options.map(([id, name]) => (
    <button key={id} className={`btn ${id === value ? "btn-on" : ""}`} aria-pressed={id === value} onClick={() => onPick(id)}>{name}</button>
  ))}</>;
}
function Slider({ label, ...rest }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex items-center gap-2"><span className="w-16 shrink-0">{label}</span><input type="range" className="min-w-0 flex-1" {...rest} /></label>;
}

interface Props {
  data: AppData; wide: boolean; onClose: () => void;
  view: CustomView; onView: (v: CustomView) => void;
  /** 큰 화면 꾸미기. 손을 멈추면 저장되는 임시 값이라, 화면에는 바로 보인다(lib/useDraft.ts). */
  big: BigSettings; onBig: (next: BigSettings) => void;
  picked: string | null; onPick: (id: string | null) => void;
  /** 작은 창 미리 보기를 그릴 자리(큰 화면 가운데). 없으면 판 안에 그린다. */
  stage: HTMLElement | null;
}

/** 꾸미기 판. 위쪽에서 큰 화면과 작은 창을 오가고, 그 아래 칸(그림, 칸, 글자·단추, 내 모양)에서 고른다. */
export default function CustomizePanel({ data, wide, onClose, view, onView, big, onBig, picked, onPick, stage }: Props) {
  const app = !!desktop();
  const target = app ? view.target : "big";
  return (
    <aside aria-label="꾸미기" className="flex flex-col gap-4 text-sm">
      <div className="flex items-center">
        <h2 className="mr-auto text-lg font-bold">꾸미기</h2>
        <button className="btn btn-main" onClick={onClose}>다 했어요</button>
      </div>
      {app && (
        <div role="tablist" aria-label="꾸밀 화면" className="flex rounded-xl bg-soft p-1">
          {([["big", "큰 화면"], ["mini", "작은 창"]] as const).map(([id, name]) => (
            <button key={id} role="tab" aria-selected={target === id} onClick={() => onView({ ...view, target: id })}
              className={`min-h-8 flex-1 rounded-lg font-bold ${target === id ? "bg-surface text-ink shadow-sm" : "text-muted"}`}>{name}</button>
          ))}
        </div>
      )}
      {target === "mini"
        ? <MiniEditor data={data} stage={stage} />
        : <BigEditor data={data} wide={wide} tab={view.tab} onTab={(tab) => onView({ ...view, tab })} big={big} onBig={onBig} picked={picked} onPick={onPick} />}
    </aside>
  );
}

function BigEditor({ data, wide, tab, onTab, big, onBig, picked, onPick }: Pick<Props, "data" | "wide" | "big" | "onBig" | "picked" | "onPick"> & { tab: CustomTab; onTab: (t: CustomTab) => void }) {
  const { settings } = data;
  const { theme, customThemes, hidden, sticker, font, layout, bigPresets } = settings;
  /** 읽을 수 없는 조합이면 화면에는 적용하지 않고 여기에만 둔다 */
  const [blocked, setBlocked] = useState<Theme | null>(null);
  const [name, setName] = useState("");
  const [presetName, setPresetName] = useState("");
  const [message, setMessage] = useState("");
  const [spot, setSpot] = useState<CardSpot | "all">("all");
  const characterFile = useRef<HTMLInputElement>(null);
  const backgroundFile = useRef<HTMLInputElement>(null);
  const stickerFile = useRef<HTMLInputElement>(null);
  const lookFile = useRef<HTMLInputElement>(null);
  const shown = blocked ?? theme;

  /* ---------- 색 ---------- */
  const pick = (t: Theme) => { setBlocked(null); setSettings({ theme: t }); };
  const paint = (key: "accent" | "bg" | "text", value: string) => {
    const next = { ...shown, id: "draft", name: "직접 고른 색", [key]: value };
    if (isReadable(next)) pick(next); else setBlocked(next);
  };
  const saveTheme = (e: React.FormEvent) => {
    e.preventDefault();
    const t = { ...theme, id: newId(), name: name.trim() || `내 테마 ${customThemes.length + 1}` };
    setSettings({ theme: t, customThemes: [...customThemes, t] });
    setName("");
  };

  /* ---------- 그림 ---------- */
  const open = async (f: File | undefined, apply: (f: File) => Promise<void>) => {
    if (!f) return;
    try { await apply(f); } catch { notify("그림 파일을 열지 못했어요."); }
  };
  // 큰 화면의 그림만 바꾼다. 작은 창의 그림은 위쪽의 "작은 창"에서 따로 고른다.
  const putCharacter = async (f: File) => {
    const image = await prepareHeaderSticker(f);
    if (hasRoom(data, image.length)) setSettings({ sticker: image }); else notify(FULL);
  };
  const putBackground = async (f: File) => {
    const image = await prepareBackground(f);
    if (hasRoom(data, image.length)) onBig({ ...big, background: { ...big.background, kind: "image", image } }); else notify(FULL);
  };
  const addSticker = async (f: File) => {
    const { image, ratio } = await prepareSticker(f);
    if (!hasRoom(data, image.length)) return notify(FULL);
    // 처음에는 화면 위쪽에 놓는다. 여러 장을 넣어도 겹쳐서 가려지지 않게 조금씩 옆으로 비껴 놓는다. 끌어서 칸 위로 옮기면 그 칸에 붙는다.
    const n = big.stickers.length % 4;
    const s: BigSticker = { id: newId(), image, ratio, anchor: "page", x: 0.45 + n * 0.1, y: 0.1 + n * 0.02, w: BIG.sticker.startW, rot: 0, flip: false, front: true };
    onBig({ ...big, stickers: [...big.stickers, s] });
    onPick(s.id);
  };
  const setSticker = (id: string, patch: Partial<BigSticker>) =>
    onBig({ ...big, stickers: big.stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const chosen = big.stickers.find((s) => s.id === picked) ?? null;

  /* ---------- 칸 ---------- */
  const setHidden = (id: WidgetId, show: boolean) => setSettings({ hidden: show ? hidden.filter((h) => h !== id) : [...hidden, id] });
  const middle = WIDGET_IDS.filter((id) => !big.side.includes(id) && !(BIG.popup as string[]).includes(id));
  const gridNow = tidy(layout.filter((i) => inGrid({ hidden, big }, i.id)));
  const middleOrder = [...readingOrder(gridNow), ...middle.filter((id) => hidden.includes(id))];
  const moveMiddle = (id: WidgetId, step: -1 | 1) => {
    const next = shiftOrder(gridNow, id, step);
    if (next !== gridNow) setSettings({ layout: [...next, ...layout.filter((i) => !next.some((n) => n.id === i.id))] });
  };
  const toSide = (id: WidgetId, side: boolean) =>
    onBig({ ...big, side: side ? [...big.side, id] : big.side.filter((s) => s !== id) });
  const spots: [CardSpot | "all", string][] = [["all", "모든 칸"], ["side", "옆줄"], ...middle.map((id) => [id, WIDGETS[id].name] as [CardSpot, string])];
  // "어느 칸"에서 고른 칸의 모양. 모서리, 비침, 테두리도 모양처럼 그 칸에만 적용한다.
  const styleNow: CardStyle = spot === "all" ? big.card : styleOf(big.card, spot);
  const everySpot: CardSpot[] = ["side", ...middle];
  /** 모든 칸을 보고 있을 때, 칸마다 값이 다르면 어느 것도 고른 것으로 보이지 않게 한다 */
  const sameShape = everySpot.every((s) => styleOf(big.card, s).shape === (s === "side" && big.card.shape === "bubble" ? "card" : big.card.shape));
  const setStyle = (patch: Partial<CardStyle>) => onBig({ ...big, card: restyle(big.card, spot, patch) });
  const showGlass = spot === "all" ? everySpot.some((s) => styleOf(big.card, s).shape === "glass") : styleNow.shape === "glass";
  const hasOwn = spot !== "all" && !!big.card.each[spot];

  /* ---------- 내 모양 ---------- */
  const lookNow = (): BigLook => lookOf({ ...settings, big });
  // 다른 분위기의 모양을 쓰면 분위기부터 통째로 바꾼 뒤 그 위에 모양을 입힌다(지금 분위기에서 꾸민 것은 간직해 둔다).
  const applyLook = (look: BigLook, said: string) => { setBlocked(null); onPick(null); setSettings({ ...switchSkin({ ...settings, big }, look.skin), ...look }, said); };
  const savePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const look = lookNow();
    if (bigPresets.length >= BIG.presets.max) return setMessage(`모양은 ${BIG.presets.max}개까지 저장할 수 있어요. 하나를 지운 뒤 저장해 주세요.`);
    if (!hasRoom(data, JSON.stringify(look).length)) return setMessage(FULL);
    const preset = { id: newId(), name: presetName.trim().slice(0, 30) || `내 모양 ${bigPresets.length + 1}`, look };
    setSettings({ big, bigPresets: [...bigPresets, preset] });
    setPresetName("");
    setMessage(`'${preset.name}' 모양을 저장했어요`);
  };
  const exportLook = () => {
    const url = URL.createObjectURL(new Blob([exportLookText(lookNow())], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "데스크메이트-큰화면-모양.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importLook = async (f: File | undefined) => {
    if (!f) return;
    try { applyLook(parseLook(await f.text()), "파일의 모양으로 바꿨어요"); } catch (e) { setMessage((e as Error).message); }
  };
  const reset = () => {
    const fresh = freshLook("flat");
    applyLook({ skin: "flat", theme: fresh.theme, font: fresh.font, sticker: null, big: fresh.big, layout: defaultLayout(), hidden: [] }, "처음 모양으로 되돌렸어요");
  };

  const row = "flex items-center gap-1.5 rounded-xl border border-line p-1.5 pl-2.5";
  const arrows = (label: string, up: (() => void) | null, down: (() => void) | null) => (
    <>
      <button className="icon-btn" aria-label={`${label} 앞으로`} title="앞으로" disabled={!up} onClick={up ?? undefined}><span className="rotate-90"><Icon name="left" size={16} /></span></button>
      <button className="icon-btn" aria-label={`${label} 뒤로`} title="뒤로" disabled={!down} onClick={down ?? undefined}><span className="rotate-90"><Icon name="right" size={16} /></span></button>
    </>
  );
  const eye = (id: WidgetId) => (
    <label className="flex min-h-8 min-w-0 flex-1 items-center gap-2">
      <input type="checkbox" className="size-4 accent-(--accent-ink)" checked={!hidden.includes(id)} onChange={(e) => setHidden(id, e.target.checked)} />
      <span className="truncate">{WIDGETS[id].name}</span>
    </label>
  );

  return (
    <>
      <div role="tablist" aria-label="꾸밀 것" className="flex flex-wrap gap-1">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={id === tab} className={`btn ${id === tab ? "btn-on" : ""}`} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "skin" && (
        <section className="flex flex-col gap-2">
          <h3 className="font-bold">분위기</h3>
          <p className="text-[13px] leading-relaxed text-muted">화면을 통째로 바꿔요. 글꼴, 캐릭터 그림, 소품, 작은 창 꾸미기, 내 모양은 분위기마다 따로 간직해서 다른 분위기로 따라가지 않아요. 돌아오면 꾸며 둔 그대로 나와요.</p>
          <ul className="flex flex-col gap-2">
            {SKINS.map((k) => {
              const on = settings.skin === k.id;
              const c = skinTheme(k.id);
              return (
                <li key={k.id}>
                  <button aria-pressed={on} onClick={() => { setBlocked(null); if (!on) setSettings(switchSkin({ ...settings, big }, k.id), `‘${k.name}’ 분위기로 바꿨어요`); }}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 p-2.5 text-left ${on ? "border-accent-ink bg-soft" : "border-line hover:bg-soft"}`}>
                    <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-xl border border-line" style={{ background: c.bg }}>
                      <span className="size-5 rounded-full" style={{ background: c.accent, boxShadow: `0 0 0 2px ${c.text}` }} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[15px]">{k.name}{on && <span className="ml-1.5 text-xs font-bold text-accent-ink">쓰는 중</span>}</b>
                      <span className="block text-[13px] leading-snug text-muted">{k.about}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button className="btn min-h-10" onClick={() => { setBlocked(null); onPick(null); setSettings(resetSkin({ ...settings, big }), "이 분위기를 처음 모습으로 되돌렸어요"); }}>이 분위기를 처음 모습으로</button>
          {settings.skin === "glass" && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-line p-3">
              <h4 className="font-bold">유리 조절</h4>
              <p className="text-[13px] leading-relaxed text-muted">글자가 잘 안 보이면 유리를 덜 비치게 하거나 테두리를 또렷하게 해 보세요. 막대를 오른쪽으로 밀수록 세져요.</p>
              <label className="flex flex-col gap-0.5">
                <span className="flex justify-between"><span>투명도 줄이기</span><span className="text-muted tabular-nums">{Math.round(big.glass.solid * 100)}%</span></span>
                <input type="range" min={0} max={1} step={0.05} value={big.glass.solid} onChange={(e) => onBig({ ...big, glass: { ...big.glass, solid: Number(e.target.value) } })} />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="flex justify-between"><span>대비 높이기</span><span className="text-muted tabular-nums">{Math.round(big.glass.contrast * 100)}%</span></span>
                <input type="range" min={0} max={1} step={0.05} value={big.glass.contrast} onChange={(e) => onBig({ ...big, glass: { ...big.glass, contrast: Number(e.target.value) } })} />
              </label>
              <button className="btn self-start" disabled={!big.glass.solid && !big.glass.contrast} onClick={() => onBig({ ...big, glass: { solid: 0, contrast: 0 } })}>원래 유리로</button>
            </div>
          )}
          <p className="text-[13px] leading-relaxed text-muted">분위기를 고르면 색, 배경, 칸 모양, 단추 모양이 함께 바뀌어요. 글꼴도 ‘분위기에 맞춤’으로 두었으면 그 분위기의 글꼴로 바뀌어요. 소품, 칸 배치, 직접 고른 글꼴, 캐릭터 그림은 그대로예요. 고른 뒤에 색이나 배경을 따로 바꿔도 돼요.</p>
        </section>
      )}

      {tab === "picture" && (
        <>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">캐릭터 그림</h3>
            <div className="flex items-center gap-1.5">
              <Sticker src={sticker} skin={settings.skin} className="mr-2 size-12" />
              <button className="btn" onClick={() => characterFile.current?.click()}>그림 고르기</button>
              <button className="btn" disabled={!sticker} onClick={() => setSettings({ sticker: null }, "기본 그림으로 바꿨어요")}>기본 그림</button>
              <input ref={characterFile} type="file" hidden accept={IMAGES} aria-label="캐릭터 그림 파일"
                onChange={(e) => { void open(e.target.files?.[0], putCharacter); e.target.value = ""; }} />
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="font-bold">배경</h3>
            <div role="group" aria-label="배경 종류" className="flex flex-wrap gap-1.5">
              <Choice options={BACKGROUNDS} value={big.background.kind}
                onPick={(kind) => (kind === "image" && !big.background.image ? backgroundFile.current?.click() : onBig({ ...big, background: { ...big.background, kind } }))} />
            </div>
            {big.background.kind === "pattern" && (
              <div role="group" aria-label="무늬" className="flex flex-wrap gap-1.5">
                <Choice options={BIG.background.patterns.map((p) => [p.id, p.name] as const)} value={big.background.pattern}
                  onPick={(pattern) => onBig({ ...big, background: { ...big.background, pattern } })} />
              </div>
            )}
            {big.background.kind === "image" && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <button className="btn" onClick={() => backgroundFile.current?.click()}>다른 그림 고르기</button>
                  <button className="btn" onClick={() => onBig({ ...big, background: { ...big.background, kind: "color", image: null } })}>그림 빼기</button>
                </div>
                <Slider label="흐리게" min={0} max={BIG.background.veilMax} step={0.05} value={big.background.veil}
                  onChange={(e) => onBig({ ...big, background: { ...big.background, veil: Number(e.target.value) } })} />
                <p className="text-[13px] leading-relaxed text-muted">그림이 진해서 글자가 잘 안 보이면 ‘흐리게’를 올려 보세요.</p>
              </>
            )}
            <label className="flex items-center gap-2">
              배경색
              <input type="color" aria-label="배경색" className="h-8 w-14 cursor-pointer" value={shown.bg} onChange={(e) => paint("bg", e.target.value)} />
              <button className="btn ml-auto" onClick={() => onTab("style")}>색 더 고르기</button>
            </label>
            <input ref={backgroundFile} type="file" hidden accept={IMAGES} aria-label="배경 그림 파일"
              onChange={(e) => { void open(e.target.files?.[0], putBackground); e.target.value = ""; }} />
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="font-bold">소품 <span className="font-normal text-muted">{big.stickers.length}/{BIG.sticker.max}</span></h3>
            <div>
              <button className="btn" disabled={big.stickers.length >= BIG.sticker.max} onClick={() => stickerFile.current?.click()}><Icon name="plus" size={15} />소품 넣기</button>
              <input ref={stickerFile} type="file" hidden accept={IMAGES} aria-label="소품 그림 파일"
                onChange={(e) => { void open(e.target.files?.[0], addSticker); e.target.value = ""; }} />
            </div>
            <p className="text-[13px] leading-relaxed text-muted">
              {wide ? "화면에서 소품을 끌어 칸 위에 걸쳐 보세요. 올려 둔 칸을 따라다녀요. 고른 소품의 동그란 손잡이로 크기를, 위쪽 ↻ 손잡이로 기울기를 바꿔요."
                : "소품을 끌어서 옮기는 일은 창을 넓게 펼치면 할 수 있어요."}
            </p>
            {big.stickers.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {big.stickers.map((s, i) => (
                  <li key={s.id} className={`${row} ${picked === s.id ? "border-accent-ink bg-soft" : ""}`}>
                    <button className="flex min-h-8 min-w-0 flex-1 items-center gap-2 text-left" aria-pressed={picked === s.id} onClick={() => onPick(picked === s.id ? null : s.id)}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저에 저장된 그림 */}
                      <img src={s.image} alt="" className="size-8 shrink-0 object-contain" />
                      <span className="truncate font-bold">소품 {i + 1}</span>
                    </button>
                    <button className="btn" onClick={() => setSticker(s.id, { front: !s.front })}>{s.front ? "칸 앞" : "칸 뒤"}</button>
                    <button className="btn" onClick={() => { onBig({ ...big, stickers: big.stickers.filter((x) => x.id !== s.id) }); if (picked === s.id) onPick(null); }}>지우기</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {chosen && (
            <section className="flex flex-col gap-2 rounded-xl bg-soft p-3">
              <h3 className="font-bold">고른 그림: 소품 {big.stickers.indexOf(chosen) + 1}</h3>
              <Slider label="크기" min={BIG.sticker.minW} max={BIG.sticker.maxW} step={2} value={chosen.w} onChange={(e) => setSticker(chosen.id, { w: Number(e.target.value) })} />
              <Slider label="기울기" min={-180} max={180} step={1} value={chosen.rot} onChange={(e) => setSticker(chosen.id, { rot: tidyAngle(Number(e.target.value), true) })} />
              <div className="flex flex-wrap gap-1.5">
                <button className={`btn ${chosen.flip ? "btn-on" : ""}`} aria-pressed={chosen.flip} onClick={() => setSticker(chosen.id, { flip: !chosen.flip })}>좌우 뒤집기</button>
                <button className="btn" disabled={!chosen.rot} onClick={() => setSticker(chosen.id, { rot: 0 })}>똑바로 세우기</button>
                <button className="btn" disabled={big.stickers.at(-1) === chosen}
                  onClick={() => onBig({ ...big, stickers: [...big.stickers.filter((s) => s !== chosen), chosen] })}>맨 위로 올리기</button>
              </div>
            </section>
          )}
        </>
      )}

      {tab === "cards" && (
        <>
          <p className="rounded-xl bg-soft p-3 text-[13px] leading-relaxed">
            {wide ? <>가운데 칸의 <b>옮기기</b>, <b>크기</b> 단추를 끌어 보세요. 키보드로는 단추를 고른 뒤 화살표 키를 눌러요.</>
              : "칸 옮기기와 크기 바꾸기는 창을 넓게 펼치면 쓸 수 있어요."}
          </p>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">보이는 칸과 순서</h3>
            <p className="text-[13px] text-muted">체크를 끄면 그 칸이 숨어요. 화살표로 순서를 바꿔요.</p>
            <h4 className="text-[13px] font-bold text-muted">왼쪽 옆줄</h4>
            {!big.side.length && <p className="text-[13px] text-muted">옆줄에 둔 칸이 없어요.</p>}
            <ul className="flex flex-col gap-1.5">
              {big.side.map((id, i) => (
                <li key={id} className={row}>
                  {eye(id)}
                  {arrows(WIDGETS[id].name, i > 0 ? () => onBig({ ...big, side: shiftSide(big.side, id, -1) }) : null, i < big.side.length - 1 ? () => onBig({ ...big, side: shiftSide(big.side, id, 1) }) : null)}
                  <button className="btn" onClick={() => toSide(id, false)}>가운데로</button>
                </li>
              ))}
            </ul>
            <h4 className="text-[13px] font-bold text-muted">가운데</h4>
            <ul className="flex flex-col gap-1.5">
              {middleOrder.map((id) => {
                const at = readingOrder(gridNow).indexOf(id);
                return (
                  <li key={id} className={row}>
                    {eye(id)}
                    {arrows(WIDGETS[id].name, at > 0 ? () => moveMiddle(id, -1) : null, at >= 0 && at < gridNow.length - 1 ? () => moveMiddle(id, 1) : null)}
                    {SIDE_ALLOWED.includes(id) && <button className="btn" onClick={() => toSide(id, true)}>옆줄로</button>}
                  </li>
                );
              })}
            </ul>
            <p className="text-[13px] text-muted">계산기는 왼쪽 아래 ‘계산기’ 단추를 누르면 떠요.</p>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="font-bold">칸 모양</h3>
            <label className="flex items-center gap-2">
              <span className="w-16 shrink-0">어느 칸</span>
              <select className="field" value={spot} onChange={(e) => setSpot(e.target.value as CardSpot | "all")}>
                {spots.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <div role="group" aria-label="모양" className="flex flex-wrap gap-1.5">
              <Choice options={spot === "side" ? SHAPES.filter(([id]) => id !== "bubble") : SHAPES} value={spot === "all" && !sameShape ? null : styleNow.shape} onPick={(shape) => setStyle({ shape })} />
            </div>
            <Slider label="모서리" min={0} max={BIG.card.radiusMax} step={1} value={styleNow.radius} onChange={(e) => setStyle({ radius: Number(e.target.value) })} />
            {showGlass && (
              <Slider label="비침" min={BIG.card.glassMin} max={BIG.card.glassMax} step={0.01} value={BIG.card.glassMin + BIG.card.glassMax - styleNow.glass}
                onChange={(e) => setStyle({ glass: BIG.card.glassMin + BIG.card.glassMax - Number(e.target.value) })} />
            )}
            <label className="flex min-h-8 items-center gap-2">
              <input type="checkbox" className="size-4 accent-(--accent-ink)" checked={styleNow.border} onChange={(e) => setStyle({ border: e.target.checked })} />
              테두리 보이기
            </label>
            {hasOwn && <button className="btn self-start" onClick={() => onBig({ ...big, card: unstyle(big.card, spot) })}>이 칸을 모든 칸과 같게</button>}
            <p className="text-[13px] leading-relaxed text-muted">
              {spot === "all" ? "지금은 모든 칸이 함께 바뀌어요. 한 칸만 바꾸려면 ‘어느 칸’에서 그 칸을 고르세요."
                : `지금은 ${spots.find(([id]) => id === spot)?.[1]} 칸만 바뀌어요. 모양, 모서리, 비침, 테두리 모두 이 칸에만 적용돼요.`}
            </p>
          </section>
        </>
      )}

      {tab === "style" && (
        <>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">색</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {[...THEMES, ...customThemes].map((t) => (
                <div key={t.id} className="flex">
                  <button aria-pressed={!blocked && theme.id === t.id} onClick={() => pick(t)}
                    className={`btn min-w-0 flex-1 justify-start ${!blocked && theme.id === t.id ? "btn-on" : ""}`}>
                    <span className="size-4 shrink-0 rounded-full border-4" style={{ background: t.accent, borderColor: t.bg, boxShadow: `0 0 0 1px ${t.text}` }} />
                    <span className="truncate">{t.name}</span>
                  </button>
                  {customThemes.includes(t) && (
                    <button className="icon-btn" aria-label={`${t.name} 테마 지우기`} title="지우기"
                      onClick={() => setSettings({ customThemes: customThemes.filter((x) => x !== t) }, "테마를 지웠어요")}><Icon name="close" size={14} /></button>
                  )}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {COLORS.map(([key, label]) => (
                <label key={key} className="flex flex-col items-center gap-1 rounded-xl border border-line p-1.5 text-[13px]">
                  {label}
                  <input type="color" className="h-8 w-full cursor-pointer" value={shown[key]} onChange={(e) => paint(key, e.target.value)} />
                </label>
              ))}
            </div>
            <p className="text-[13px] text-muted">포인트 색이 단추와 체크 칸의 색이에요.</p>
            {!blocked && theme.id === "draft" && (
              <form onSubmit={saveTheme} className="flex gap-1.5">
                <input className="field" aria-label="테마 이름" placeholder="테마 이름 (예: 딸기우유)" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
                <button className="btn btn-main" type="submit">저장</button>
              </form>
            )}
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">글자</h3>
            <FontPicker label="큰 화면 글꼴" skin={settings.skin} value={font} onChange={(next) => setSettings({ font: next })}
              usedElsewhere={fontsInUse({ ...settings, font: { font: "default", custom: null } })} />
            <Slider label="크기" min={BIG.text.scaleMin} max={BIG.text.scaleMax} step={0.05} value={big.scale} onChange={(e) => onBig({ ...big, scale: Number(e.target.value) })} />
            <p className="text-[13px] leading-relaxed text-muted">크기를 바꾸면 글자와 칸이 함께 커지거나 작아져요. 지금 {Math.round(big.scale * 100)}%</p>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">단추 모양</h3>
            <div role="group" aria-label="단추 모양" className="flex flex-wrap gap-1.5">
              <Choice options={BUTTONS} value={big.buttons} onPick={(buttons) => onBig({ ...big, buttons })} />
            </div>
          </section>
        </>
      )}

      {tab === "presets" && (
        <>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">내 모양 <span className="font-normal text-muted">{bigPresets.length}/{BIG.presets.max}</span></h3>
            <form className="flex gap-1.5" onSubmit={savePreset}>
              <input className="field" aria-label="모양 이름" placeholder="이름 (예: 겨울 책상)" maxLength={30} value={presetName} onChange={(e) => setPresetName(e.target.value)} />
              <button className="btn btn-main" type="submit">지금 모양 저장</button>
            </form>
            {!bigPresets.length && <p className="text-[13px] text-muted">지금 꾸민 모양에 이름을 붙여 저장해 두면, 나중에 한 번에 바꿔 쓸 수 있어요.</p>}
            <ul className="flex flex-col gap-1.5">
              {bigPresets.map((p) => (
                <li key={p.id} className={row}>
                  <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                  <button className="btn" onClick={() => applyLook(p.look, `'${p.name}' 모양으로 바꿨어요`)}>쓰기</button>
                  <button className="icon-btn" aria-label={`${p.name} 모양 지우기`} title="지우기"
                    onClick={() => setSettings({ bigPresets: bigPresets.filter((x) => x.id !== p.id) }, "모양을 지웠어요")}><Icon name="trash" size={16} /></button>
                </li>
              ))}
            </ul>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">파일로 나누기</h3>
            <div className="flex flex-wrap gap-1.5">
              <button className="btn" onClick={exportLook}>모양 내보내기</button>
              <button className="btn" onClick={() => lookFile.current?.click()}>모양 불러오기</button>
              <input ref={lookFile} type="file" hidden accept="application/json,.json" aria-label="모양 파일"
                onChange={(e) => { void importLook(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            {message && <p role="status" className="text-[13px] font-bold text-accent-ink">{message}</p>}
            <p className="text-[13px] leading-relaxed text-muted">내보낸 파일에는 꾸민 모양과 그림만 들어 있어요. 할 일, 일정, 메모는 들어가지 않아요.</p>
          </section>
          <button className="btn min-h-10" onClick={reset}>처음 모양으로 되돌리기</button>
          <p className="text-[13px] leading-relaxed text-muted">되돌려도 할 일, 일정, 메모는 지워지지 않아요.</p>
        </>
      )}

      {blocked && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border-2 border-danger p-2.5">
          <p><b className="text-danger">글자가 잘 안 보이는 조합이에요.</b> 그래서 화면에는 아직 적용하지 않았어요.</p>
          <p className="rounded-lg border border-line px-2 py-1" style={{ background: blocked.bg, color: blocked.text }}>이렇게 보여요</p>
          <div className="flex flex-wrap gap-1.5">
            <button className="btn btn-main" onClick={() => pick({ ...blocked, text: fixText(blocked) })}>글자색을 맞춰 적용</button>
            <button className="btn" onClick={() => setBlocked(null)}>고른 색 취소</button>
          </div>
        </div>
      )}
    </>
  );
}
