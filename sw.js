// 오프라인 대비: 궁 안에서 신호가 끊겨도 첫 화면·그림·글꼴·지도 조각을 보이게
// 그림이나 CDN 주소를 바꾸면 V를 올려야 옛 판이 지워짐
const V = "gbg-v4"; // v4: 콘솔 안 카카오 로그인 단추 // v3: v2 때 '/' 자리에 콘솔 화면이 담겼을 수 있어 비움
const TILES = "gbg-tiles-v1"; // 지도 조각은 따로 담아 개수를 묶음 (판을 올려도 지울 필요 없음)
const MAX_TILES = 200; // 경복궁 둘레를 확대 단계 두셋으로 보기에 넉넉함 (약 3~5MB)
const LOCAL = ["/", ...["king", "gungnyeo", "sinha", "dog", "gate-frame", "gate-door-l", "gate-door-r"].map((n) => `/images/${n}.webp`)];
const CDN = [
  "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_20-04@1.0/ChosunGs.woff",
  "https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_20-04@1.0/ChosunGu.woff",
];
const CACHED_HOSTS = ["cdn.jsdelivr.net", "unpkg.com"];
const TILE_HOST = "tile.openstreetmap.org";

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(V);
  await c.addAll(LOCAL);
  await Promise.all(CDN.map((u) => c.add(u).catch(() => {}))); // CDN 하나가 막혀도 설치는 마침
  await self.skipWaiting();
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V && k !== TILES) await caches.delete(k);
  await self.clients.claim();
})()));

// 담기는 응답을 돌려준 뒤에 끝나므로 e.waitUntil로 묶어야 브라우저가 중간에 서비스 워커를 멈추지 않음
// 용량이 꽉 차 담기지 못해도 화면에는 영향 없이 넘어감
async function keep(name, req, res) {
  try {
    const c = await caches.open(name);
    await c.put(req, res);
    if (name === TILES) { // 오래 담긴 것부터 지워 개수를 지킴 (keys()는 담은 순서)
      const keys = await c.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_TILES)).map((k) => c.delete(k)));
    }
  } catch {}
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return; // 해설사 물음(POST /api/chat)은 절대 담지 않음
  const url = new URL(req.url);
  // 첫 화면은 늘 새 판을 먼저, 끊겼을 때만 담아 둔 판
  // 앱 첫 화면('/')을 열었을 때만 담음: /console 같은 다른 화면이 '/' 자리를 덮어쓰지 않게
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { if (r.ok && url.pathname === "/") e.waitUntil(keep(V, "/", r.clone())); return r; })
      .catch(() => caches.match("/")));
    return;
  }
  const local = url.origin === location.origin && url.pathname.startsWith("/images/");
  const tile = url.hostname === TILE_HOST;
  if (!local && !tile && !CACHED_HOSTS.includes(url.hostname)) return;
  const name = tile ? TILES : V;
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) e.waitUntil(keep(name, req, r.clone()));
    return r;
  })));
});
