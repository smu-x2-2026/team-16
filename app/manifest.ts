import type { MetadataRoute } from "next";

/** 앱용 화면 파일(out/)을 만들 때도 파일로 뽑히게 한다 */
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "데스크메이트",
    short_name: "데스크메이트",
    description: "오늘 할 일, 일정, 메모를 한 화면에서",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fff9fb",
    theme_color: "#fff9fb",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
