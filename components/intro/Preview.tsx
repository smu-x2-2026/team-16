"use client";
import { useEffect, useRef, useState } from "react";

/** 미리 보기 안의 화면 크기. 넓은 화면 모습이 나오도록 실제 컴퓨터 창만 하게 잡고, 자리에 맞춰 줄여서 보여 준다. */
const WIDTH = 1280;
const HEIGHT = 800;

/**
 * 소개 화면에 끼워 넣는 "직접 눌러 보는 미리 보기".
 * 진짜 데스크메이트를 예시 데이터로 연 것이라 할 일을 적고 체크하는 것까지 그대로 된다. 여기서 바꾼 것은 저장되지 않는다.
 */
export default function Preview() {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / WIDTH);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-b-[18px] bg-bg" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
      {scale > 0 && (
        <iframe src="/?demo=embed" title="예시 데이터로 연 데스크메이트" loading="lazy"
          className="absolute top-0 left-0 origin-top-left border-0" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }} />
      )}
    </div>
  );
}
