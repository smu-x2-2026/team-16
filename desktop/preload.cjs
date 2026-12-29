/**
 * 화면(lib/desktop.ts)과 창(desktop/main.cjs)을 이어 주는 다리.
 * 여기 적힌 것만 화면에서 쓸 수 있다. 기능을 늘릴 때는 세 파일에 같은 이름으로 적는다.
 */
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("deskmateApp", {
  platform: process.platform,
  openMini: (options) => ipcRenderer.send("mini:open", options),
  closeMini: () => ipcRenderer.send("mini:close"),
  showMain: () => ipcRenderer.send("main:show"),
  setMiniSize: (size) => ipcRenderer.send("mini:size", size),
  setMiniPinned: (pinned) => ipcRenderer.send("mini:pinned", pinned),
  setMiniIgnoreMouse: (ignore) => ipcRenderer.send("mini:ignore-mouse", ignore),
  dragMini: (phase) => ipcRenderer.send("mini:drag", phase),
});
