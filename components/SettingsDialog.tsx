"use client";
import { useEffect, useRef, useState } from "react";
import { toKey } from "@/lib/date";
import { countAll } from "@/lib/planner";
import { install, useInstall } from "@/lib/pwa";
import { exportText, parseBackup } from "@/lib/storage";
import { update } from "@/lib/store";
import type { AppData } from "@/lib/types";
import Notice from "./Notice";

const summary = (d: AppData) =>
  `할 일 ${d.todos.length + d.rules.length}개, 일정 ${d.schedule.length}개, 메모 ${d.memos.length}개, D-day ${d.ddays.length}개`;

export default function SettingsDialog({ data, onClose, onHistory }: { data: AppData; onClose: () => void; onHistory: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<AppData | null>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  const status = useInstall();
  useEffect(() => { dialog.current?.showModal(); }, []);

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportText(data)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `데스크메이트-백업-${toKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    setIncoming(null);
    setReading(true);
    // 파일을 못 열면 브라우저가 영어로 알려 주므로, 여는 것과 내용을 확인하는 것을 나눈다
    const text = await f.text().catch(() => null);
    try {
      if (text === null) throw new Error("파일을 열지 못했어요. 파일이 옮겨지거나 지워지지 않았는지 확인해 주세요.");
      setIncoming(parseBackup(text));
    } catch (e) { setError((e as Error).message); }
    setReading(false);
  };

  const pick = () => file.current?.click();
  /** 파일은 맞지만 안에 적힌 것이 하나도 없을 때 */
  const blank = !!incoming && countAll(incoming) === 0;

  const apply = () => { if (incoming) update(() => incoming, "파일을 불러왔어요"); dialog.current?.close(); };

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="settings-title"
      className="m-auto w-[min(480px,calc(100vw-24px))] rounded-[20px] border-2 border-line bg-surface p-5 text-sm leading-relaxed text-ink backdrop:bg-black/40">
      <div className="flex flex-col gap-5">
        <div className="flex items-center">
          <h2 id="settings-title" className="mr-auto text-lg font-bold">저장과 설치</h2>
          <button className="btn" onClick={() => dialog.current?.close()}>닫기</button>
        </div>
        <section className="flex flex-col gap-2">
          <h3 className="font-bold">내 기록 보관하기</h3>
          <p><b>이 브라우저에만 저장돼요.</b> 다른 컴퓨터나 다른 브라우저에서는 보이지 않고, 인터넷 사용 기록을 지우면 함께 사라질 수 있어요. 가끔 파일로 내보내 두세요.</p>
          <p className="text-muted">지금: {summary(data)}</p>
          <div className="flex flex-wrap gap-1.5">
            <button className="btn btn-main" onClick={download}>파일로 내보내기</button>
            <button className="btn" disabled={reading} onClick={pick}>파일 불러오기</button>
            <input ref={file} type="file" hidden accept=".json,application/json" aria-label="백업 파일"
              onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <p className="text-[13px] text-muted">예전 설치형 데스크메이트의 deskmate-data.json도 불러올 수 있어요.</p>
          {reading && <p role="status" className="font-bold">파일을 불러오는 중이에요…</p>}
          {error && <Notice onRetry={pick}>{error}</Notice>}
          {blank && (
            <Notice onRetry={pick} extra={<button className="btn" onClick={apply}>그래도 불러오기</button>}>
              이 파일에는 적힌 내용이 하나도 없어요.{countAll(data) > 0 && ` 불러오면 지금 있는 기록 ${countAll(data)}개가 사라져요.`} ‘다시 하기’를 눌러 다른 파일을 골라 주세요.
            </Notice>
          )}
          {incoming && !blank && (
            <div role="alert" className="flex flex-col gap-2 rounded-xl bg-soft p-3">
              <p>파일 속 내용: {summary(incoming)}<br /><b>지금 내용을 이 파일로 바꿀까요?</b></p>
              <div className="flex gap-1.5">
                <button className="btn btn-main" onClick={apply}>바꾸기</button>
                <button className="btn" onClick={() => setIncoming(null)}>그만두기</button>
              </div>
            </div>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="font-bold">지난 기록</h3>
          <p>지우거나 정리한 것을 다시 볼 수 있어요.</p>
          <button className="btn self-start" onClick={onHistory}>지난 기록 보기</button>
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="font-bold">바탕화면 아이콘으로 열기</h3>
          {status === "installed" ? <p>설치된 앱으로 열려 있어요.</p>
            : status === "ready" ? <button className="btn btn-main self-start" onClick={() => void install()}>이 컴퓨터에 설치하기</button>
              : (
                <ul className="list-disc pl-5">
                  <li><b>Chrome:</b> 주소창 오른쪽의 설치 아이콘을 누르거나, ⋮ 메뉴의 &lsquo;전송, 저장, 공유&rsquo;에서 설치를 골라요.</li>
                  <li><b>Edge:</b> … 메뉴의 &lsquo;앱&rsquo;에서 &lsquo;이 사이트를 앱으로 설치&rsquo;를 골라요.</li>
                </ul>
              )}
        </section>
      </div>
    </dialog>
  );
}
