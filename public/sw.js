// 인터넷이 끊겨도 데스크메이트가 열리게 화면 파일을 보관한다.
// 할 일과 메모는 여기가 아니라 브라우저 저장소(lib/storage.ts)에 있다.
const CACHE = "deskmate-v1";
const BASE = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

/** 테마의 그림과 글꼴, 소개 화면의 그림. 한 번 받은 것은 보관해 두고 인터넷이 없을 때 꺼내 쓴다. */
const KEEP = ["/backgrounds/", "/characters/", "/fonts/", "/intro/"];
/** 인터넷이 없어도 열리는 화면 */
const PAGES = ["/", "/intro"];

/** 그 화면이 쓰는 파일 목록을 HTML에서 찾아 함께 보관한다 */
async function keepPage(response, path) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const files = [...new Set(html.match(/\/(?:_next\/static|intro)\/[^"'\\\s?)]+/g) || [])];
  await Promise.all(files.map(async (f) => (await cache.match(f)) || cache.add(f)));
  await cache.put(path, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(BASE.slice(1));
    const page = await fetch("/", { cache: "reload" });
    if (!page.ok) throw new Error("첫 화면을 받지 못했습니다");
    await keepPage(page, "/");
    // 소개 화면은 못 받아도 앱을 쓰는 데 지장이 없다
    await fetch("/intro").then((r) => (r.ok ? keepPage(r, "/intro") : null)).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("deskmate-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  // 화면: 새 버전을 먼저 받고, 안 되면 보관해 둔 것을 쓴다
  if (request.mode === "navigate") {
    if (!PAGES.includes(url.pathname)) return;
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) event.waitUntil(keepPage(fresh.clone(), url.pathname).catch(() => {}));
        return fresh;
      } catch {
        return (await caches.match(url.pathname)) || Response.error();
      }
    })());
    return;
  }
  // 테마 그림과 글꼴: 보관해 둔 것을 바로 보여 주고, 뒤에서 새 것을 받아 바꿔 둔다
  if (KEEP.some((p) => url.pathname.startsWith(p))) {
    const refresh = fetch(request).then(async (fresh) => {
      if (fresh.ok && fresh.status === 200) await (await caches.open(CACHE)).put(url.pathname, fresh.clone());
      return fresh;
    });
    event.waitUntil(refresh.catch(() => {}));
    event.respondWith(caches.match(url.pathname).then((saved) => saved || refresh));
    return;
  }
  // 이름에 버전이 들어 있는 파일: 보관해 둔 것을 먼저 쓴다
  if (url.pathname.startsWith("/_next/static/") || BASE.includes(url.pathname)) {
    event.respondWith((async () => {
      const saved = await caches.match(request);
      if (saved) return saved;
      const fresh = await fetch(request);
      if (fresh.ok) { const copy = fresh.clone(); event.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy))); }
      return fresh;
    })());
  }
});
