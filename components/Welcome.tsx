import { reopen } from "@/lib/demo";

/**
 * 아직 아무것도 적지 않은 사람에게만 보이는 첫 안내. 무엇을 하는 앱인지 한 줄, 가장 중요한 단추 하나, 눌러 볼 예시 하나.
 * 하나라도 적으면 저절로 사라진다. 새 기능이 아니라 이미 있는 할 일 칸과 예시 체험으로 데려가기만 한다.
 */
export default function Welcome({ onStart }: { onStart: () => void }) {
  return (
    <section aria-label="처음 오셨나요" className="solid flex flex-wrap items-center gap-x-5 gap-y-2.5 rounded-[20px] border-2 border-accent-ink bg-surface px-4 py-3">
      <p className="min-w-0 flex-1 basis-64 text-base leading-snug font-bold">할 일, 일정, 메모를 한 화면에 모아 보는 데스크메이트예요.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" className="btn btn-main min-h-11! px-5! text-[15px]!" onClick={onStart}>첫 할 일 적기</button>
        <button type="button" className="min-h-11 text-sm font-bold text-accent-ink underline underline-offset-4" onClick={() => reopen("/?demo=1")}>예시 화면 눌러 보기</button>
      </div>
    </section>
  );
}
