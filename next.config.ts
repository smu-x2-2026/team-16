import type { NextConfig } from "next";

/** `npm run app`일 때만 켜진다. 앱에 넣을 화면 파일을 out/ 폴더에 만든다. 웹 배포(Vercel)에는 영향이 없다. */
const forDesktop = process.env.DESKMATE_DESKTOP === "1";

const nextConfig: NextConfig = {
  turbopack: { root: __dirname },
  ...(forDesktop ? { output: "export" as const } : {}),
};

export default nextConfig;
