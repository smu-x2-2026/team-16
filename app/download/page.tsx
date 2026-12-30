/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element --
   앱으로 가는 링크는 화면을 새로 열어야 한다(소개 화면과 같은 이유). 그림은 public/landing에 미리 줄여 둔 파일이다. */
import type { Metadata } from "next";
import downloads from "@/data/downloads.json";
import { palette } from "@/lib/color";
import { THEMES } from "@/lib/storage";

export const metadata: Metadata = {
  title: "데스크메이트 · 내려받기",
  description: "할 일·일정·메모를 한 화면에 모으고 내 취향대로 꾸미는 책상 위 플래너. Windows와 Mac 앱을 내려받거나 웹에서 바로 써 보세요.",
};

const SKINS = [
  { id: "note", name: "공책", text: "종이와 연필, 손글씨" },
  { id: "soft", name: "클레이", text: "말랑한 점토 조각" },
  { id: "glass", name: "유리나무", text: "눈 내리는 밤, 유리 숲" },
  { id: "hud", name: "우주", text: "조종석 창 너머의 별" },
] as const;

const FEATURES = [
  { title: "오늘이 한 화면에", text: "할 일, 일정 시간표, 메모, 달력, D-day를 창 하나에서 봐요. 여기저기 흩어 적을 필요가 없어요.", image: "/landing/big-flat.webp", alt: "데스크메이트 큰 화면. 왼쪽에 캐릭터와 달력, 가운데에 할 일과 일정, 메모가 있다" },
  { title: "내 취향대로 직접 꾸미기", text: "색, 배경 그림, 칸 모양, 글꼴, 캐릭터, 소품까지 하나씩 바꿔 세상에 하나뿐인 내 테마를 만들고, 저장해 두고 바꿔 써요.", image: "/landing/custom.webp", alt: "초록 언덕 배경에 별과 하트 소품을 붙여 직접 꾸민 화면" },
  { title: "일하는 동안에도, 작은 창", text: "다른 창 위에 늘 떠 있는 작은 창으로 오늘 할 일을 바로 보고 바로 체크해요. 작은 창도 테마를 따라가고 따로 꾸밀 수 있어요.", image: "/landing/mini-note.webp", alt: "공책 테마의 작은 창. 오늘 할 일 네 개가 보인다", small: true },
];

const HOW = [
  { os: "Windows", steps: ["내려받은 zip의 압축을 풀어요.", "Deskmate 폴더 안의 Deskmate.exe를 더블클릭해요.", "‘Windows의 PC 보호’ 창이 뜨면 [추가 정보] → [실행]을 눌러요."] },
  { os: "Mac", steps: ["내려받은 zip을 더블클릭해 풀어요.", "Deskmate 앱을 오른쪽 클릭(또는 control+클릭)하고 [열기]를 눌러요.", "‘확인되지 않은 개발자’ 안내가 뜨면 한 번 더 [열기]를 눌러요. 그래도 안 열리면 시스템 설정 → 개인정보 보호 및 보안에서 [그래도 열기]를 눌러요."] },
];

export default function DownloadPage() {
  const ready = downloads.items.some((d) => d.url);
  return (
    <div style={palette(THEMES[0]) as React.CSSProperties} className="min-h-dvh bg-bg text-ink">
      <style>{`.jua{font-family:'Jua',var(--font-sans);font-weight:400;letter-spacing:-0.01em}`}</style>

      <header className="relative overflow-hidden bg-[linear-gradient(160deg,#ffe3ec,#fff9fb_55%,#ffeef4)]">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center gap-6 px-5 pt-14 pb-12 text-center">
          <div className="flex items-end justify-center gap-1 min-[640px]:gap-3" aria-hidden="true">
            {SKINS.map((s, i) => <img key={s.id} src={`/characters/${s.id}.webp`} alt="" className={`w-[74px] min-[640px]:w-[120px] ${i % 2 ? "translate-y-2" : ""}`} />)}
          </div>
          <p className="rounded-full bg-accent-ink px-4 py-1.5 text-sm font-bold text-surface">한 화면 플래너를 소개합니다</p>
          <h1 className="jua text-[56px] leading-none text-accent-ink min-[720px]:text-[104px]">데스크메이트</h1>
          <p className="max-w-[640px] text-[18px] leading-relaxed min-[720px]:text-[21px]">
            할 일 · 일정 · 메모를 <b>한 화면에</b> 모으고,<br className="max-[520px]:hidden" /> 테마와 그림으로 <b>내 취향대로 꾸미는</b> 책상 위 플래너
          </p>

          <div id="get" className="mt-2 grid w-full max-w-[900px] gap-3 min-[760px]:grid-cols-3">
            {downloads.items.map((d) => (
              <a key={d.id} href={d.url || undefined} aria-disabled={!d.url} target={d.url ? "_blank" : undefined} rel="noreferrer"
                className={`flex flex-col items-center gap-1 rounded-3xl border-2 px-4 py-4 text-center no-underline transition ${d.url ? "border-accent-ink bg-accent-ink text-surface shadow-[0_6px_0_rgb(120_50_80/0.35)] hover:-translate-y-0.5" : "cursor-not-allowed border-line bg-surface text-muted"}`}>
                <span className="jua text-[26px] leading-tight">{d.os}</span>
                <span className="text-[13px] opacity-90">{d.detail}</span>
                <span className="mt-1 text-[14px] font-bold">{d.url ? `내려받기${d.size ? ` · ${d.size}` : ""}` : "준비 중"}</span>
              </a>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[15px]">
            <a href="/" className="btn min-h-11! px-5! text-[15px]!">설치 없이 웹에서 바로 써 보기</a>
            <a href="/?demo=1" className="font-bold text-accent-ink underline underline-offset-4">예시 데이터로 체험하기</a>
          </div>
          <p className="text-[13px] text-muted">
            {downloads.version} · {downloads.updated} · 무료 · 가입 없음{!ready && " · 앱 파일은 곧 올라와요"}
          </p>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1120px] flex-col gap-20 px-5 py-16">
        <section aria-label="소개 영상" className="flex flex-col items-center gap-4">
          <h2 className="jua text-[34px] min-[720px]:text-[44px]">30초로 보는 데스크메이트</h2>
          <video controls preload="metadata" poster="/landing/poster.webp" className="w-full max-w-[960px] rounded-3xl border-2 border-line bg-black shadow-xl">
            <source src="/landing/promo.mp4" type="video/mp4" />
          </video>
        </section>

        <section aria-label="할 수 있는 것" className="flex flex-col gap-14">
          {FEATURES.map((f, i) => (
            <article key={f.title} className={`flex flex-col items-center gap-6 min-[860px]:flex-row ${i % 2 ? "min-[860px]:flex-row-reverse" : ""}`}>
              <div className="flex flex-1 flex-col gap-3 text-center min-[860px]:text-left">
                <p className="jua text-xl text-accent-ink">0{i + 1}</p>
                <h2 className="jua text-[34px] leading-tight min-[720px]:text-[42px]">{f.title}</h2>
                <p className="text-[17px] leading-relaxed text-muted">{f.text}</p>
              </div>
              <div className={`flex flex-[1.4] justify-center ${f.small ? "rounded-3xl bg-[linear-gradient(135deg,#6f8fb0,#d8c7b4_70%,#e9b99a)] p-8" : ""}`}>
                <img src={f.image} alt={f.alt} loading="lazy" className={f.small ? "w-[300px] drop-shadow-2xl" : "w-full rounded-2xl border-2 border-line shadow-xl"} />
              </div>
            </article>
          ))}
        </section>

        <section aria-label="테마" className="flex flex-col items-center gap-6">
          <h2 className="jua text-center text-[34px] min-[720px]:text-[44px]">테마 하나로, 분위기를 통째로</h2>
          <p className="max-w-[640px] text-center text-[17px] leading-relaxed text-muted">고르는 순간 색, 배경, 글꼴, 캐릭터가 함께 바뀌어요. 테마마다 꾸민 것은 따로 기억해 둬요.</p>
          <ul className="grid w-full gap-4 min-[720px]:grid-cols-2">
            {SKINS.map((s) => (
              <li key={s.id} className="overflow-hidden rounded-3xl border-2 border-line bg-surface shadow-md">
                <img src={`/landing/big-${s.id}.webp`} alt={`${s.name} 테마를 고른 화면`} loading="lazy" className="w-full" />
                <p className="flex items-center gap-3 px-4 py-3"><img src={`/characters/${s.id}.webp`} alt="" className="size-12" /><b className="jua text-2xl">{s.name}</b><span className="text-muted">{s.text}</span></p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="안심하고 쓰기" className="rounded-[32px] bg-soft px-6 py-10 text-center">
          <h2 className="jua text-[34px] text-accent-ink min-[720px]:text-[44px]">가볍게, 안심하고</h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-3">
            {["한 번 열면 인터넷 없이도", "로그인 없이", "내 컴퓨터에만 저장"].map((t) => <li key={t} className="jua rounded-full border-2 border-accent-ink bg-surface px-6 py-2 text-[22px] text-accent-ink">{t}</li>)}
          </ul>
          <p className="mt-4 text-[17px] text-muted">내가 적은 내용은 어디로도 보내지 않아요. 옮길 때는 파일로 내보내면 돼요.</p>
        </section>

        <section aria-label="앱 켜는 방법" className="flex flex-col gap-5">
          <h2 className="jua text-center text-[34px] min-[720px]:text-[44px]">내려받은 앱 켜는 방법</h2>
          <div className="grid gap-4 min-[760px]:grid-cols-2">
            {HOW.map((h) => (
              <div key={h.os} className="rounded-3xl border-2 border-line bg-surface p-6">
                <h3 className="jua text-2xl text-accent-ink">{h.os}</h3>
                <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-[16px] leading-relaxed">{h.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </div>
            ))}
          </div>
          <p className="text-center text-[14px] leading-relaxed text-muted">
            수업용 시험판이라 개발자 서명이 없어서 처음 열 때 운영체제의 보호 안내가 떠요. 설치 과정은 없고, 지울 때는 폴더(앱)를 지우면 돼요.<br />
            Mac용은 실제 Mac에서 아직 확인하지 못했어요. 열리지 않으면 웹에서 써 주세요.
          </p>
          <p className="text-center"><a href="#get" className="btn btn-main min-h-11! px-6! text-[15px]!">내려받기로 올라가기</a></p>
        </section>
      </main>

      <footer className="border-t-2 border-line px-5 py-8 text-center text-[13px] leading-relaxed text-muted">
        데스크메이트 · 16조 · <a href="/intro" className="underline underline-offset-2">소개와 사용법</a><br />
        캐릭터와 우주 배경 그림은 AI로 만든 그림이에요. 글꼴은 SIL Open Font License로 공개된 글꼴을 썼어요.
      </footer>
    </div>
  );
}
