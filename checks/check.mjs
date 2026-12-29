/**
 * 핵심 기능이 아직 되는지 확인하는 검사. 실행: node checks/check.mjs
 * 앱이 실제로 쓰는 계산 코드(lib/)를 그대로 불러와 확인하고, 빌드해 둔 것이 있으면 앱을 잠깐 켜서 화면도 열어 본다.
 * 검사를 더하려면 아래에 check("무엇이 되는지", () => 참이면 통과) 를 한 줄 더 적는다.
 * 내 기록은 건드리지 않는다. 여기의 할 일은 모두 지어낸 예시다.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer as listen } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { createServer } from "vite"; // vitest에 들어 있는 것이라 따로 설치하지 않는다

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const results = [];
async function check(name, run) {
  try {
    const answer = await run();
    results.push({ name, ok: answer === true, why: answer === true ? "" : String(answer || "결과가 달라요") });
  } catch (e) {
    results.push({ name, ok: false, why: String(e?.message ?? e).split("\n")[0] });
  }
}
/** 내용이 같으면 통과(적힌 순서는 상관없다), 다르면 무엇이 나왔는지 짧게 알려 준다 */
const brief = (v) => { const t = JSON.stringify(v); return t.length > 160 ? `${t.slice(0, 160)}…` : t; };
const same = (got, want) => isDeepStrictEqual(got, want) || `정답은 ${brief(want)}인데 ${brief(got)}이(가) 나왔어요`;

const vite = await createServer({ configFile: false, root, logLevel: "silent", appType: "custom", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, resolve: { alias: { "@": root } } });
const load = (file) => vite.ssrLoadModule(`/lib/${file}.ts`);

const TODAY = "2026-12-29", NEXT = "2026-12-30";
let seq = 0;
const id = () => `check-${++seq}`;

try {
  const planner = await load("planner"), date = await load("date"), calc = await load("calculator"), rules = await load("check");
  const storage = await load("storage"), history = await load("history"), skin = await load("skin"), assets = await load("assets");
  const names = (d, day) => planner.todosOn(d, day).map((t) => t.text).sort();
  const press = (keys) => keys.split(" ").reduce((s, k) => calc.press(s, k), calc.EMPTY_CALC).current;
  const sample = () => ({
    ...storage.emptyData(),
    todos: [{ id: "a", text: "과제 쓰기", date: TODAY, done: false }, { id: "b", text: "자료 찾기", date: TODAY, done: true }],
    rules: [{ id: "r", text: "물 마시기", repeat: "daily", startDate: TODAY, endDate: null, doneDates: [], skipDates: [] }],
    memos: [{ id: "m", text: "예시 메모", date: null, updatedAt: 1 }],
  });

  // 사용자가 정답을 정한 예시 5개 (12/29)
  await check("할 일 3개 중 1개를 끝내면 1개로 센다", () => {
    const d = sample();
    return same([planner.todosOn(d, TODAY).length, planner.todosOn(d, TODAY).filter((t) => t.done).length], [3, 1]);
  });
  await check("이틀 뒤는 D-2로 나온다", () => same(date.formatDday(date.diffDays(TODAY, "2026-12-31")), "D-2"));
  await check("남은 일을 내일로 넘겨도 매일 하는 일은 오늘에도 남는다", () => {
    const d = { ...sample(), todos: [sample().todos[0]] };
    const moved = planner.postpone(d, ["a"], TODAY, id);
    return same([names(moved, TODAY), names(moved, NEXT)], [["물 마시기"], ["과제 쓰기", "물 마시기"]]);
  });
  await check("계산기는 곱하기와 나누기를 먼저 한다 (2+3×4=14)", () => same([press("2 + 3 * 4 ="), press("8 / 2 * 4 =")], ["14", "16"]));
  await check("날짜가 없거나 이상한 연도인 D-day는 막는다", () => !!rules.checkDay("") && !!rules.checkDay("0001-01-01") && rules.checkDay("2026-12-31") === null);

  // 잘못 적었을 때
  await check("빈칸과 200자가 넘는 글은 안내하고 막는다", () => !!rules.checkText("  ", 200, "적어 주세요") && !!rules.checkText("가".repeat(201), 200, "") && rules.checkText("과제", 200, "") === null);
  await check("0으로 나누면 안내가 나온다", () => same(press("5 / 0 ="), calc.CALC_ERROR));

  // 저장
  await check("저장했다가 다시 열어도 내용이 같다", () => { const d = sample(); return same(storage.parseBackup(storage.exportText(d)), d); });
  await check("다른 파일을 불러오면 거절한다", () => { try { storage.parseBackup('{"hello":1}'); return "거절하지 않았어요"; } catch { return true; } });
  await check("완료 정리한 일이 지난 기록에 남는다", () => {
    const d = sample();
    return same(history.keepPast(d, planner.clearDone(d, TODAY), 1, id).history.map((p) => p.text), ["자료 찾기"]);
  });

  // 꾸미기
  await check("테마를 바꿨다 돌아와도 꾸민 것과 할 일이 그대로다", () => {
    const d = sample();
    const mine = { ...d.settings, motto: "예시 다짐", theme: { ...d.settings.theme, accent: "#336699" } };
    const away = { ...mine, ...skin.switchSkin(mine, "glass") };
    const back = { ...away, ...skin.switchSkin(away, mine.skin) };
    return away.skin === "glass" && away.theme.accent !== "#336699" && same([back.theme.accent, back.motto], ["#336699", "예시 다짐"]);
  });
  await check("인터넷이 끊겼을 때 쓸 테마 파일이 모두 있다", () => {
    const lost = assets.allSkinAssets().filter((f) => !existsSync(`public${f}`));
    return lost.length ? `없는 파일: ${lost.join(", ")}` : true;
  });
} catch (e) {
  results.push({ name: "앱의 계산 코드 불러오기", ok: false, why: String(e?.message ?? e).split("\n")[0] });
} finally {
  await vite.close();
}

// KEY와 비밀번호
const git = (...args) => { try { return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch (e) { if (e.status === 1) return ""; throw e; } };
const skipped = [];
if (existsSync(".git")) {
  await check(".env 파일이 GitHub에 올라가지 않는다", () => {
    const bad = git("ls-files").split("\n").filter((f) => /(^|\/)\.env/.test(f) && !f.endsWith(".env.example"));
    return bad.length ? `올라가는 파일: ${bad.join(", ")}` : /^\.env/m.test(readFileSync(".gitignore", "utf8"));
  });
  await check("코드에 KEY나 비밀번호로 보이는 글이 없다", () => {
    const shape = "(sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AIza[0-9A-Za-z_-]{30,}|eyJ[A-Za-z0-9_-]{20,}[.]eyJ|postgres(ql)?://[^ /]+:[^ @]+@|BEGIN [A-Z ]*PRIVATE KEY)";
    const found = git("grep", "-nIlE", shape, "--", ":!*package-lock.json", ":!checks/check.mjs").trim();
    return found ? `살펴볼 파일: ${found.replaceAll("\n", ", ")}` : true;
  });
} else skipped.push("KEY와 .env 검사: git으로 받은 폴더가 아니라서 건너뜀");

// 화면 열어 보기
if (existsSync(".next/BUILD_ID")) {
  const port = await new Promise((done) => { const s = listen(); s.listen(0, () => { const { port } = s.address(); s.close(() => done(port)); }); });
  const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { stdio: "ignore" });
  const open = async (where) => (await fetch(`http://localhost:${port}${where}`)).text();
  await check("앱이 켜지고 첫 화면, 소개, 작은 창이 열린다", async () => {
    for (let i = 0; ; i++) {
      try { await open("/"); break; } catch (e) { if (i > 60) throw e; await new Promise((r) => setTimeout(r, 250)); }
    }
    const pages = { "첫 화면": await open("/"), 소개: await open("/intro"), "작은 창": await open("/mini"), "인터넷 끊김 대비": await open("/sw.js") };
    const want = { "첫 화면": "불러오는 중", 소개: "사용 설명서", "작은 창": "작은 창", "인터넷 끊김 대비": "/backgrounds/" };
    const bad = Object.keys(want).filter((k) => !pages[k].includes(want[k]));
    return bad.length ? `열리지 않은 화면: ${bad.join(", ")}` : true;
  });
  app.kill();
} else skipped.push("화면 열어 보기: 먼저 npm run build를 하면 확인할 수 있어요");

for (const r of results) console.log(`${r.ok ? "통과" : "실패"}  ${r.name}${r.ok ? "" : `\n      이유: ${r.why}`}`);
for (const s of skipped) console.log(`건너뜀  ${s}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length}개 가운데 ${results.length - failed}개 통과, ${failed}개 실패`);
process.exit(failed ? 1 : 0);
