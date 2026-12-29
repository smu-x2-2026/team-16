"use client";
import { styleOf } from "@/lib/big";
import type { BigCardLook, CardSpot } from "@/lib/types";
import { Stickers } from "./Stickers";

/**
 * 큰 화면의 칸 하나. 바탕(card-bg)을 내용과 따로 그려서, 소품이 칸 뒤나 앞에 걸치고 단추는 늘 소품 위에 보이게 한다.
 * 쌓이는 순서는 app/globals.css의 "큰 화면의 칸"에 적어 두었다.
 */
export default function Card({ spot, look, label, tail = "left", editing = false, className = "", style, children }: {
  spot: CardSpot; look: BigCardLook; label: string;
  /** 말풍선일 때 꼬리가 나오는 쪽 */
  tail?: "left" | "top";
  editing?: boolean; className?: string; style?: React.CSSProperties; children: React.ReactNode;
}) {
  // 모양은 칸마다 따로 고를 수 있어서, 모서리와 비침을 이 칸의 바탕에 직접 적는다
  const own = styleOf(look, spot);
  return (
    <section aria-label={label} data-anchor={spot} className={`card relative min-w-0 ${className}`} style={style}>
      <Stickers anchor={spot} front={false} />
      <div aria-hidden="true" className="card-bg" data-shape={own.shape} data-tail={tail}
        data-border={own.border ? undefined : "off"} data-editing={editing || undefined}
        style={{ "--card-r": `${own.radius}px`, "--card-glass": own.glass } as React.CSSProperties} />
      {children}
      <Stickers anchor={spot} front />
    </section>
  );
}
