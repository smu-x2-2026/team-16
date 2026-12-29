/**
 * 데스크메이트 앱(설치 파일)의 창을 띄우는 곳.
 *
 * - 큰 화면: 웹과 똑같은 화면(app/page.tsx)을 보통 창으로 연다.
 * - 작은 창: app/mini/page.tsx를 위쪽 줄이 없는 투명 창으로 연다.
 *
 * 화면 내용은 여기서 만들지 않는다. 여기는 "창"만 다룬다.
 * 화면에서 부르는 이름은 desktop/preload.cjs와 lib/desktop.ts에 같은 이름으로 적혀 있다.
 */
const { app, BrowserWindow, dialog, ipcMain, net, protocol, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "..");
/** `npm run app`이 만들어 두는 화면 파일 폴더 */
const OUT = path.join(ROOT, "out");
/** 고치면서 볼 때만 쓴다. 예: DESKMATE_URL=http://localhost:3000 */
const DEV_URL = process.env.DESKMATE_URL || null;
const BASE = DEV_URL || "app://deskmate";
const ICON = path.join(ROOT, "public", "icon-512.png");
const PRELOAD = path.join(__dirname, "preload.cjs");
/** 화면이 보내는 크기가 이상해도 이 범위를 넘지 않게 한다 */
const MINI_LIMIT = { min: 200, max: 900 };
/** 빈 곳 클릭을 뒤 창으로 넘기는 기능은 Windows와 macOS에서만 된다 */
const CAN_PASS_CLICKS = process.platform === "win32" || process.platform === "darwin";

let mainWin = null;
let miniWin = null;
let drag = null;
/** 작은 창 둘레의 투명한 여유 공간(px). 화면이 알려 준다. */
let miniMargin = 0;
let quitting = false;

protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

/* ---------- 화면 파일 보여 주기 ---------- */

function fileFor(urlPath) {
  let rel = decodeURIComponent(urlPath);
  if (rel.endsWith("/")) rel += "index.html";
  let file = path.join(OUT, rel);
  if (file !== OUT && !file.startsWith(OUT + path.sep)) return null;
  if (!path.extname(file)) file += ".html";
  return fs.existsSync(file) ? file : null;
}

function serveScreens() {
  protocol.handle("app", (request) => {
    const url = new URL(request.url);
    const file = url.host === "deskmate" ? fileFor(url.pathname) : null;
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response("찾을 수 없어요", { status: 404 });
  });
}

/** 데스크메이트 화면 밖으로 나가는 이동과 새 창을 막는다 */
function lock(win) {
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(BASE)) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
}

const webPreferences = { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true };

/* ---------- 작은 창 자리 기억하기 ---------- */

const statePath = () => path.join(app.getPath("userData"), "window-state.json");
function readState() {
  try { return JSON.parse(fs.readFileSync(statePath(), "utf8")); } catch { return {}; }
}
/** 눈에 보이는 위젯의 오른쪽 아래 모서리를 기억한다(창 둘레의 투명한 여유 공간은 뺀다) */
function saveMiniSpot() {
  if (!miniWin) return;
  const b = miniWin.getBounds();
  const spot = { miniRight: b.x + b.width - miniMargin, miniBottom: b.y + b.height - miniMargin };
  try { fs.writeFileSync(statePath(), JSON.stringify(spot)); } catch { /* 못 적어도 쓰는 데는 문제없다 */ }
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function miniSize(o) {
  const n = (v, fallback) => (Number.isFinite(v) ? clamp(Math.round(v), MINI_LIMIT.min, MINI_LIMIT.max) : fallback);
  const size = { width: n(o && o.width, 493), height: n(o && o.height, 520) };
  // 여유 공간은 창의 절반을 넘을 수 없다
  const margin = Number.isFinite(o && o.margin) ? clamp(Math.round(o.margin), 0, Math.floor(Math.min(size.width, size.height) / 2) - 20) : 0;
  return { size, margin };
}
/**
 * 위젯의 오른쪽 아래 모서리(right, bottom)를 기준으로 창을 놓는다.
 * 위젯은 화면 밖으로 나가지 않게 하되, 창 둘레의 투명한 여유 공간은 화면 밖으로 나가도 된다.
 */
function placeMini(size, margin, right, bottom) {
  const area = screen.getDisplayNearestPoint({ x: right, y: bottom }).workArea;
  return {
    x: clamp(right + margin - size.width, area.x - margin, area.x + area.width - size.width + margin),
    y: clamp(bottom + margin - size.height, area.y - margin, area.y + area.height - size.height + margin),
    ...size,
  };
}
function setMiniBounds(bounds) {
  // Linux는 크기를 못 바꾸게 한 창의 크기를 코드로도 못 바꿔서 잠깐 풀어 준다
  const unlock = process.platform === "linux";
  if (unlock) miniWin.setResizable(true);
  miniWin.setBounds(bounds);
  if (unlock) miniWin.setResizable(false);
}

/* ---------- 창 만들기 ---------- */

function openMain() {
  mainWin = new BrowserWindow({
    width: 1280, height: 820, minWidth: 380, minHeight: 480,
    title: "데스크메이트", icon: ICON, backgroundColor: "#fff9fb", autoHideMenuBar: true, webPreferences,
  });
  lock(mainWin);
  mainWin.loadURL(BASE + "/");
  // 작은 창이 떠 있을 때 큰 화면을 닫으면 끄지 않고 숨기기만 한다
  mainWin.on("close", (e) => { if (miniWin && !quitting) { e.preventDefault(); mainWin.hide(); } });
  mainWin.on("closed", () => { mainWin = null; });
}

function showMain() {
  if (!mainWin) return openMain();
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function openMini(options) {
  if (miniWin) { miniWin.show(); return; }
  const { size, margin } = miniSize(options);
  miniMargin = margin;
  const area = screen.getPrimaryDisplay().workArea;
  const saved = readState();
  const right = Number.isFinite(saved.miniRight) ? saved.miniRight : area.x + area.width - 24;
  const bottom = Number.isFinite(saved.miniBottom) ? saved.miniBottom : area.y + area.height - 24;
  miniWin = new BrowserWindow({
    ...placeMini(size, margin, right, bottom),
    frame: false, transparent: true, backgroundColor: "#00000000", hasShadow: false,
    resizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: !options || options.pinned !== false,
    show: false, title: "데스크메이트 작은 창", icon: ICON, webPreferences,
  });
  lock(miniWin);
  miniWin.loadURL(BASE + "/mini");
  miniWin.once("ready-to-show", () => {
    miniWin.show();
    if (mainWin) mainWin.minimize();
  });
  miniWin.on("closed", () => {
    miniWin = null;
    drag = null;
    if (!quitting) showMain();
  });
}

/* ---------- 화면이 보내는 부탁 ---------- */

const fromMain = (e) => mainWin && e.sender === mainWin.webContents;
const fromMini = (e) => miniWin && e.sender === miniWin.webContents;

ipcMain.on("mini:open", (e, options) => { if (fromMain(e)) openMini(options); });
ipcMain.on("mini:close", (e) => { if (fromMini(e)) { saveMiniSpot(); miniWin.close(); } });
ipcMain.on("main:show", (e) => { if (fromMini(e)) showMain(); });
ipcMain.on("mini:pinned", (e, pinned) => { if (fromMini(e)) miniWin.setAlwaysOnTop(pinned === true); });
ipcMain.on("mini:size", (e, o) => {
  if (!fromMini(e)) return;
  // 위젯의 오른쪽 아래 모서리는 그대로 두고 크기와 여유 공간만 바꾼다
  const b = miniWin.getBounds();
  const right = b.x + b.width - miniMargin;
  const bottom = b.y + b.height - miniMargin;
  const { size, margin } = miniSize(o);
  miniMargin = margin;
  setMiniBounds(placeMini(size, margin, right, bottom));
  saveMiniSpot();
});
ipcMain.on("mini:ignore-mouse", (e, ignore) => {
  if (!fromMini(e) || !CAN_PASS_CLICKS) return;
  if (ignore === true) miniWin.setIgnoreMouseEvents(true, { forward: true });
  else miniWin.setIgnoreMouseEvents(false);
});
// 위쪽 줄이 없어서 창 옮기기를 직접 한다. 마우스가 움직인 만큼 창을 따라 옮긴다.
ipcMain.on("mini:drag", (e, phase) => {
  if (!fromMini(e)) return;
  const cursor = screen.getCursorScreenPoint();
  if (phase === "start") {
    drag = { cursor, bounds: miniWin.getBounds() };
  } else if (phase === "move" && drag) {
    const { bounds } = drag;
    // 크기를 함께 다시 넣는다. 화면 배율이 125% 같은 PC에서 옮길 때마다 창이 조금씩 커지는 것을 막는다.
    miniWin.setBounds({ ...bounds, x: bounds.x + cursor.x - drag.cursor.x, y: bounds.y + cursor.y - drag.cursor.y });
  } else if (phase === "end") {
    drag = null;
    saveMiniSpot();
  }
});

/* ---------- 시작과 끝 ---------- */

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => { if (miniWin) miniWin.show(); else showMain(); });
  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(() => {
    app.setAppUserModelId("deskmate");
    if (!DEV_URL && !fs.existsSync(path.join(OUT, "index.html"))) {
      dialog.showErrorBox("데스크메이트", "화면 파일이 아직 없어요.\n검은 창에서 npm run app 을 실행해 주세요.");
      app.quit();
      return;
    }
    serveScreens();
    openMain();
  });
}
