"use client";
import { useEffect, useRef } from "react";
import Icon from "../Icon";

/** 단추를 누르면 옆에 뜨는 작은 도구(계산기, D-day 관리). 화면을 가리지 않아서 다른 칸을 보면서 쓸 수 있다. */
export default function Popup({ title, onClose, className = "", children }: { title: string; onClose: () => void; className?: string; children: React.ReactNode }) {
  // 열리면 이 창으로 초점을 옮긴다. 그래야 바로 Esc로 닫고, 계산기는 바로 키보드로 칠 수 있다.
  const box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  return (
    <section ref={box} tabIndex={-1} role="dialog" aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      className={`pop solid outline-none absolute bottom-0 left-full z-[8] ml-3 flex flex-col gap-2 rounded-[20px] border-2 border-line bg-surface p-3 shadow-2xl ${className}`}>
      <div className="flex items-center">
        <h2 className="mr-auto text-[15px] font-bold">{title}</h2>
        <button className="icon-btn" aria-label={`${title} 닫기`} onClick={onClose}><Icon name="close" size={16} /></button>
      </div>
      {children}
    </section>
  );
}
