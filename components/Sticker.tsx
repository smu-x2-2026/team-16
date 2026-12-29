"use client";
import { useState } from "react";
import { useAssetVersion } from "@/lib/assetStore";
import { skinCharacter } from "@/lib/skin";
import type { Skin } from "@/lib/types";

/**
 * 캐릭터 그림. 사용자가 넣은 그림(src)이 있으면 그것을, 없으면 그 분위기(skin)의 기본 캐릭터를,
 * 그것도 없거나 그림을 받지 못했으면 직접 그린 곰 얼굴을 보여 준다(깨진 그림 표시가 보이지 않게).
 */
export default function Sticker({ src, skin, className, style }: { src: string | null; skin?: Skin; className?: string; style?: React.CSSProperties }) {
  const version = useAssetVersion();
  const [broken, setBroken] = useState("");
  src ??= skin ? skinCharacter(skin) : null;
  const mark = `${version}:${src}`;
  if (src && broken !== mark) {
    // eslint-disable-next-line @next/next/no-img-element -- 브라우저에 저장된 그림이라 최적화 서버를 쓰지 않는다
    return <img key={mark} src={src} alt="" onError={() => setBroken(mark)} className={`object-contain ${className ?? ""}`} style={style} />;
  }
  return (
    <svg viewBox="8 8 84 84" className={className} style={style} aria-hidden="true">
      <g stroke="#5a424a" strokeWidth="4" fill="#fff">
        <circle cx="28" cy="26" r="14" /><circle cx="72" cy="26" r="14" />
      </g>
      <circle cx="28" cy="26" r="7" fill="#ffd1dc" /><circle cx="72" cy="26" r="7" fill="#ffd1dc" />
      <ellipse cx="50" cy="58" rx="34" ry="30" fill="#fff" stroke="#5a424a" strokeWidth="4" />
      <circle cx="38" cy="54" r="3.5" fill="#5a424a" /><circle cx="62" cy="54" r="3.5" fill="#5a424a" />
      <ellipse cx="30" cy="61" rx="5.5" ry="3.2" fill="#ffb3c6" /><ellipse cx="70" cy="61" rx="5.5" ry="3.2" fill="#ffb3c6" />
      <path d="M44 61 Q50 67 56 61" fill="none" stroke="#5a424a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
