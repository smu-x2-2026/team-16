/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element --
   앱으로 가는 링크는 화면을 새로 열어야 한다(체험 화면의 예시 내용과 내 내용이 섞이지 않게).
   그림은 public/intro에 미리 줄여 둔 파일이라 최적화 서버를 쓰지 않는다. */
import type { Metadata } from "next";
import Icon, { type IconName } from "@/components/Icon";
import Preview from "@/components/intro/Preview";
import Sticker from "@/components/Sticker";
import { palette } from "@/lib/color";
import { THEMES } from "@/lib/storage";

export const metadata: Metadata = {
  title: "데스크메이트 소개",
  description: "오늘 할 일, 일정, 메모를 한 화면에서 보고 내 취향대로 꾸미는 플래너",
};

const POINTS: { icon: IconName; title: string; text: string }[] = [
  { icon: "todo", title: "오늘이 한 화면에", text: "할 일, 일정, 메모, 달력, D-day를 한 화면에서 봐요. 창을 여러 개 오갈 필요가 없어요." },
  { icon: "brush", title: "내 취향대로 꾸미기", text: "분위기 다섯 가지, 배경, 캐릭터 그림, 소품, 칸 모양까지. 정해 준 모양이 아니라 내가 만든 책상이에요." },
  { icon: "window", title: "작은 창으로 곁에", text: "다른 일을 하면서 작은 창으로 오늘 할 일을 확인해요. 컴퓨터 앱에서도, 웹(PC의 Chrome, Edge)에서도 띄울 수 있어요." },
  { icon: "save", title: "가입 없이, 내 컴퓨터에만", text: "로그인도 서버도 없어요. 적은 내용은 내 브라우저와 컴퓨터에만 있고, 파일로 내보내 보관할 수 있어요." },
];

/** 사용 설명서. 무엇을 넣으면(입력) 화면에 무엇이 나오는지(결과)를 짝지어 적는다. */
const STEPS: { title: string; input: string; result: string; image: string; alt: string }[] = [
  { title: "할 일 적기", input: "할 일 칸 아래에 적고 Enter를 눌러요. ‘매일’이나 ‘매주’를 고르면 되풀이돼요.",
    result: "목록에 바로 생겨요. 체크하면 줄이 그어지고 위쪽 진행 막대가 차올라요. 못 한 일은 ‘남은 일 내일로’로 넘겨요.", image: "/intro/todo.webp", alt: "할 일 칸. 여섯 개 중 하나를 체크해서 진행 막대가 조금 찬 모습" },
  { title: "일정 넣기", input: "시간표에서 원하는 시간을 누르거나 ‘+ 일정’을 눌러 제목과 시간을 적어요.",
    result: "시간표에 그 시간만큼 칸이 생겨요. 빨간 선이 지금 시각이에요. 날짜 아래에는 ‘다음 일정’이 한 줄로 보여요.", image: "/intro/schedule.webp", alt: "일정 칸. 시간표에 일정 세 개와 지금 시각을 나타내는 선이 있는 모습" },
  { title: "메모 남기기", input: "‘+ 메모’를 눌러 적어요. ‘자유’는 늘 보이는 메모, ‘날짜별’은 그날에만 보이는 메모예요.",
    result: "적는 대로 저장돼요. 따로 저장 단추를 누르지 않아도 돼요.", image: "/intro/memo.webp", alt: "메모 칸에 메모 한 장이 적혀 있는 모습" },
  { title: "꾸미기", input: "왼쪽 아래 ‘꾸미기’를 눌러 분위기를 고르고, 배경과 소품, 칸 모양을 바꿔요.",
    result: "화면 전체가 바로 바뀌어요. 마음에 들면 ‘내 모양’에 저장해 두고 바꿔 쓸 수 있어요.", image: "/intro/skins.webp", alt: "같은 화면을 공책, 클레이, 유리나무, 우주 분위기로 바꾼 네 가지 모습" },
  { title: "작은 창 띄우기", input: "컴퓨터 앱이나 웹(PC의 Chrome, Edge)에서 ‘작은 창’을 눌러요.",
    result: "다른 창 위에 오늘 할 일, 일정, 메모만 담은 작은 창이 떠요. 체크는 큰 화면과 바로 맞춰져요.", image: "/intro/mini.webp", alt: "바탕화면 위에 떠 있는 작은 창. 오늘 할 일이 보이는 모습" },
];

const FAQ: [string, string][] = [
  ["적은 내용은 어디에 저장되나요?", "지금 쓰는 브라우저(앱에서는 이 컴퓨터) 안에만 저장돼요. 서버로 보내지 않아요. 그래서 다른 기기에서는 보이지 않아요."],
  ["다른 컴퓨터로 옮기려면요?", "‘저장’에서 파일로 내보낸 뒤, 다른 컴퓨터의 데스크메이트에서 그 파일을 불러오면 돼요."],
  ["체험하다가 바꾼 것은 남나요?", "남지 않아요. 예시 데이터로 체험하는 화면은 저장하지 않아서, 내가 쓰던 내용을 건드리지 않아요."],
  ["인터넷이 끊겨도 쓸 수 있나요?", "네. 한 번 연 뒤에는 인터넷이 없어도 열리고, 적은 내용도 그대로 있어요."],
];

export default function IntroPage() {
  const cta = (
    <div className="flex flex-wrap justify-center gap-2.5">
      <a href="/?demo=1" className="btn btn-main min-h-11! px-5! text-[15px]!">예시 데이터로 체험하기</a>
      <a href="/" className="btn min-h-11! px-5! text-[15px]!">내 데스크메이트 시작하기</a>
    </div>
  );
  return (
    <div style={palette(THEMES[0]) as React.CSSProperties} className="min-h-dvh bg-bg text-ink">
      <main className="mx-auto flex max-w-[1080px] flex-col gap-20 px-5 pt-10 pb-16">
        <header className="flex flex-col items-center gap-5 text-center">
          <p className="flex items-center gap-2 text-lg font-extrabold"><Sticker src={null} className="size-10" />데스크메이트</p>
          <h1 className="text-[34px] leading-tight font-extrabold tracking-tight min-[720px]:text-[46px]">오늘 할 일, 일정, 메모를<br />책상 위 한 화면에</h1>
          <p className="max-w-[620px] text-[17px] leading-relaxed text-muted">
            할 일과 일정, 메모를 한곳에 모아 보고, 캐릭터와 색, 소품으로 내 취향대로 꾸미는 플래너예요. 가입도 로그인도 없이 바로 써요.
          </p>
          {cta}
          <img src="/intro/main.webp" alt="데스크메이트의 큰 화면. 왼쪽에 캐릭터와 달력, 가운데에 할 일과 일정, 아래에 메모가 있다" width={1200} height={750}
            className="mt-3 w-full rounded-[20px] border-2 border-line shadow-xl" />
        </header>

        <section aria-labelledby="points" className="flex flex-col gap-6">
          <h2 id="points" className="text-center text-[26px] font-extrabold">어떤 서비스인가요</h2>
          <ul className="grid gap-3 min-[720px]:grid-cols-2">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3.5 rounded-[20px] border-2 border-line bg-surface p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-soft text-accent-ink"><Icon name={p.icon} size={22} /></span>
                <div><h3 className="text-[17px] font-bold">{p.title}</h3><p className="mt-1 text-[15px] leading-relaxed text-muted">{p.text}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="try" className="flex flex-col gap-5">
          <div className="text-center">
            <h2 id="try" className="text-[26px] font-extrabold">직접 눌러 보세요</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">아래는 그림이 아니라 진짜 화면이에요. 예시 데이터가 들어 있으니 할 일을 적고 체크해 보세요. 여기서 바꾼 것은 저장되지 않아요.</p>
          </div>
          <div className="rounded-[20px] border-2 border-line bg-surface shadow-xl">
            <div aria-hidden="true" className="flex items-center gap-1.5 border-b-2 border-line px-4 py-2.5">
              <i className="size-3 rounded-full bg-line" /><i className="size-3 rounded-full bg-line" /><i className="size-3 rounded-full bg-line" />
              <span className="ml-2 text-[13px] text-muted">데스크메이트 · 예시 데이터</span>
            </div>
            <Preview />
          </div>
          <div className="flex justify-center"><a href="/?demo=1" className="btn">크게 열어서 체험하기</a></div>
        </section>

        <section aria-labelledby="guide" className="flex flex-col gap-8">
          <div className="text-center">
            <h2 id="guide" className="text-[26px] font-extrabold">사용 설명서</h2>
            <p className="mt-2 text-[15px] text-muted">무엇을 넣으면 화면에 무엇이 나오는지, 순서대로 보여 드려요.</p>
          </div>
          <ol className="flex flex-col gap-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid items-center gap-5 rounded-[20px] border-2 border-line bg-surface p-5 min-[720px]:grid-cols-[1fr_1.15fr]">
                <div className="flex flex-col gap-3">
                  <h3 className="flex items-center gap-2.5 text-xl font-extrabold">
                    <span className="grid size-8 place-items-center rounded-full bg-accent text-base text-on-accent">{i + 1}</span>{s.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed"><b className="mr-2 rounded-md bg-soft px-2 py-0.5 text-[13px] text-accent-ink">넣는 것</b>{s.input}</p>
                  <p className="text-[15px] leading-relaxed"><b className="mr-2 rounded-md bg-soft px-2 py-0.5 text-[13px] text-accent-ink">나오는 것</b>{s.result}</p>
                </div>
                <img src={s.image} alt={s.alt} loading="lazy" className="w-full rounded-2xl border border-line" />
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="faq" className="flex flex-col gap-4">
          <h2 id="faq" className="text-center text-[26px] font-extrabold">자주 묻는 것</h2>
          <div className="flex flex-col gap-2">
            {FAQ.map(([q, a]) => (
              <details key={q} className="rounded-2xl border-2 border-line bg-surface px-5 py-3.5">
                <summary className="cursor-pointer text-base font-bold">{q}</summary>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <footer className="flex flex-col items-center gap-4 text-center">
          <p className="text-xl font-extrabold">지금 바로 써 보세요</p>
          {cta}
          <p className="text-[13px] text-muted">데스크메이트 · 가입 없이 쓰는 내 책상 플래너</p>
        </footer>
      </main>
    </div>
  );
}
