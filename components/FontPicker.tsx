"use client";
import { useRef, useState } from "react";
import { deleteFont, saveFont } from "@/lib/fontStore";
import { MINI } from "@/lib/mini";
import type { FontChoice } from "@/lib/types";

interface Props {
  /** 화면에 읽어 줄 이름. 예: "큰 화면 글꼴" */
  label: string;
  value: FontChoice;
  onChange: (next: FontChoice) => void;
  /** 다른 곳(큰 화면, 작은 창, 저장해 둔 모양)에서 쓰고 있는 글꼴 파일의 id. 이 파일들은 지우지 않는다. */
  usedElsewhere: string[];
  /** 지금 분위기. 이 분위기에 어울리는 글꼴 세 가지를 목록 위쪽에 따로 묶어 보여 준다. */
  skin?: string;
}

/**
 * 글꼴 고르기. 분위기에 맞춘 글꼴(기본), 컴퓨터에 있는 글꼴 몇 가지, 앱에 함께 넣은 무료 글꼴, 사용자가 넣은 글꼴 파일 하나 중에서 고른다.
 * 큰 화면 꾸미기와 작은 창 꾸미기가 함께 쓰고, 고른 값은 각자 따로 저장한다.
 */
export default function FontPicker({ label, value, onChange, usedElsewhere, skin }: Props) {
  const all = MINI.fonts as { id: string; name: string; skin?: string }[];
  const fits = all.filter((f) => f.skin && f.skin === skin);
  const rest = all.filter((f, i) => i > 0 && !fits.includes(f));
  const file = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const drop = (id: string | undefined) => { if (id && !usedElsewhere.includes(id)) void deleteFont(id); };

  const add = async (f: File | undefined) => {
    if (!f) return;
    setProblem("");
    try {
      const custom = await saveFont(f);
      const old = value.custom?.id;
      onChange({ font: "custom", custom });
      drop(old);
    } catch (e) { setProblem((e as Error).message); }
  };
  const remove = () => {
    const old = value.custom?.id;
    onChange({ custom: null, font: value.font === "custom" ? MINI.fonts[0].id : value.font });
    drop(old);
  };

  return (
    <div className="flex flex-col gap-2">
      <select className="field" aria-label={label} value={value.font} onChange={(e) => onChange({ ...value, font: e.target.value })}>
        <option value={all[0].id}>{all[0].name}</option>
        {fits.length > 0 && <optgroup label="이 분위기에 어울리는 글꼴">{fits.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>}
        {fits.length > 0
          ? <optgroup label="다른 글꼴">{rest.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</optgroup>
          : rest.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        {value.custom && <option value="custom">내 글꼴: {value.custom.name}</option>}
      </select>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn" onClick={() => file.current?.click()}>{value.custom ? "글꼴 파일 바꾸기" : "글꼴 파일 넣기"}</button>
        {value.custom && <button className="btn" onClick={remove}>내 글꼴 지우기</button>}
        <input ref={file} type="file" hidden accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" aria-label={`${label} 파일`}
          onChange={(e) => { void add(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {problem && <p role="alert" className="text-[13px] font-bold text-danger">{problem}</p>}
    </div>
  );
}
