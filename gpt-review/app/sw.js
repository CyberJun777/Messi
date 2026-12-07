// 오프라인 대비: 궁 안에서 신호가 끊겨도 첫 화면·그림·글꼴·지도 조각을 보이게
// 그림이나 CDN 주소를 바꾸면 V를 올려야 옛 판이 지워짐
const V = "gbg-v1";
const LOCAL = ["/", ...["king", "gungnyeo", "sinha", "dog", "gate-frame", "gate-door-l", "gate-door-r"].map((n) => `/images/${n}.webp`)];
const CDN = [
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_20-04@1.0/ChosunGs.woff",
  "https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_20-04@1.0/ChosunGu.woff",
];
const CACHED_HOSTS = ["cdn.jsdelivr.net", "unpkg.com", "tile.openstreetmap.org"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(V);
  await c.addAll(LOCAL);
  await Promise.all(CDN.map((u) => c.add(u).catch(() => {}))); // CDN 하나가 막혀도 설치는 마침
  await self.skipWaiting();
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

const keep = (req, res) => { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); };

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // 해설사 물음(POST /api/chat)은 절대 담지 않음
  const url = new URL(req.url);
  // 첫 화면은 늘 새 판을 먼저, 끊겼을 때만 담아 둔 판
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { if (r.ok) keep("/", r); return r; })
      .catch(() => caches.match("/")));
    return;
  }
  const local = url.origin === location.origin && url.pathname.startsWith("/images/");
  // shortcut: 지도 조각은 크기 제한 없이 쌓임(경복궁 둘레만 보면 수 MB), 넓게 쓰이면 개수 제한을 둘 것
  if (!local && !CACHED_HOSTS.includes(url.hostname)) return;
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) keep(req, r); return r; })));
});
