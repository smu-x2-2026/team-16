/** 앱에 넣을 화면 파일을 out/ 폴더에 만든다. Windows와 맥에서 같은 명령으로 돌게 따로 뺐다. */
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const result = spawnSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], {
  cwd: path.join(__dirname, ".."),
  stdio: "inherit",
  env: { ...process.env, DESKMATE_DESKTOP: "1" },
});
process.exit(result.status ?? 1);
