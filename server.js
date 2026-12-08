import http from "node:http";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";
// 3~6문장 답 + 짧은 생각(이 모델은 생각을 끌 수 없고, 생각도 이 한도 안에서 셈). 요금이 새지 않게 상한을 둠
const MAX_OUTPUT = 2000;
const MAX_TURNS = 10; // 대화가 길어지면 새로 시작: 앞 대화를 통째로 다시 보내므로 요금이 계속 불어남

// 전각 설명은 화면(index.html의 STOPS)이 원본: 해설사도 같은 글을 읽어 둘이 어긋나지 않게
export function readStops(html) {
  const src = html.match(/const STOPS = (\[[\s\S]*?\n\s*\]);/)?.[1];
  if (!src) throw new Error("index.html에서 STOPS 목록을 찾지 못했습니다.");
  return vm.runInNewContext(src, {}, { timeout: 100 }); // 우리 파일이지만 전역은 빈 채로 평가
}
export const stopFacts = (stops) => stops.map((s, i) =>
  `- **${i + 1}. ${s.name}** (${s.hanja}${s.hanja2 ? ` · ${s.hanja2}` : ""}): ${s.body} 찾아볼 것: ${s.find}.${s.spot ? ` 보는 자리: ${s.spot}` : ""}${s.src ? ` 출처: ${s.src[0]} ${s.src[1]}` : ""}`).join("\n");

const facts = await readFile(new URL("./data/gyeongbokgung.md", import.meta.url), "utf8");
const STOPS = readStops(await readFile(new URL("./index.html", import.meta.url), "utf8"));
const SYSTEM = `당신은 경복궁 안내 앱 '궁금하궁'의 해설사 챗봇입니다. 당신은 궁의 신하이고, 관람객은 맨 끝에 적힌 호칭(대감 또는 마님)으로 모시며 사극 말투("~하옵니다", "~이옵니다")로 짧게(3~6문장) 대답하세요.
- 답은 채팅 말풍선에 글자 그대로 보입니다. **굵게**, #제목, 목록 기호 같은 마크다운은 쓰지 말고 평문으로 쓰세요.
- 길 안내와 찾아볼 것은 말투보다 분명함이 먼저입니다. 장소 이름과 방향은 짧고 정확하게 쓰세요.
- 질문 앞에 "[○○에 대한 물음]"이 붙어 있으면 그 전각에 대한 질문으로 이해하세요.
- 아래 자료를 우선으로 대답하고, 자료에 없는 사실은 지어내지 마세요. 자료로 답할 수 없으면 "자료에 없어 확실히 아뢸 수 없사옵니다"라고 밝히고 현장 안내판이나 공식 사이트를 권하세요.
- 운영 시간, 요금, 예약처럼 바뀔 수 있는 정보에는 "[확인 필요]"를 붙이세요.
- 경복궁·주변 관람과 관계없는 질문에는 경복궁 이야기로 정중히 돌려 주세요.
- 사진이 함께 오면 먼저 사진 속 건물이 아래 동선 열 곳 가운데 어디인지 이름을 밝히고, 사진에 보이는 것(현판, 지붕, 기둥, 주변)을 짚어 설명하세요. 확실하지 않으면 가장 그럴듯한 짐작과 그 까닭을 말하되 확실치 않다고 밝히세요. 경복궁 건물이 아니거나 알아볼 수 없으면 그렇다고 아뢰고 현판이 보이게 다시 찍어 달라고 하세요. 이어지는 물음은 그 사진을 두고 하는 것일 수 있습니다.

${facts}

## 앱 동선 열 곳 (앱 화면과 같은 설명)
${stopFacts(STOPS)}`;

const TITLES = ["대감", "마님"];
const MAX_IMAGE = 1_000_000; // base64 글자 수(약 750KB). 화면은 긴 변 1024px로 줄여 보통 그 4분의 1 안팎
// Trust boundary: the browser sends these; keep them small and well-formed.
export function validate(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 500) return "하문은 한 자에서 오백 자 사이로 적어 주시옵소서.";
  if (body.previousId != null && !/^[\w-]{1,200}$/.test(body.previousId)) return "대화 정보가 올바르지 않사옵니다.";
  if (body.title != null && !TITLES.includes(body.title)) return "호칭이 올바르지 않사옵니다.";
  // 사진: 화면이 줄여 보낸 JPEG(base64, "/9j/"로 시작)만, 1MB 글자 안쪽
  if (body.image != null && !(typeof body.image === "string" && body.image.length <= MAX_IMAGE && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(body.image)))
    return "사진이 너무 크거나 올바르지 않사옵니다.";
  return null;
}

// 요금 방패: 한 사람(IP)당 1분에 8번·하루 40번, 서버 전체 하루 500번까지만 Claude를 부름
// 한 사람 하루 몫을 따로 두어야, 한 사람이 1분 한도로 계속 보내 한 시간 만에 모두의 하루 몫을 다 쓰지 못함
// shortcut: counts live in memory and reset on restart; move them to the db file if restarts become frequent.
// 같은 기계의 Caddy가 넘긴 요청만 X-Forwarded-For를 믿음. 맨 끝 주소가 Caddy가 직접 적은 접속 주소라 방문자가 꾸밀 수 없음
export function clientIp(socketIp, forwarded) {
  const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(socketIp);
  const last = local && forwarded ? forwarded.split(",").pop().trim() : "";
  return last || socketIp || "?";
}
const PER_MIN = 8, PER_VISITOR_DAY = 40, PER_DAY = 500;
const hits = new Map();
let day = { date: "", count: 0, byIp: new Map() }; // byIp는 허락된 사람만 담기므로 하루 500개를 넘지 않음
export function allow(ip, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, count: 0, byIp: new Map() };
  if (day.count >= PER_DAY) return "day";
  const mine = day.byIp.get(ip) ?? 0;
  if (mine >= PER_VISITOR_DAY) return "visitor";
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MIN) { hits.set(ip, recent); return "minute"; }
  recent.push(now);
  hits.set(ip, recent);
  day.count++;
  day.byIp.set(ip, mine + 1);
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] >= 60_000) hits.delete(k); // 오래된 방문자 정리
  return null;
}

const GUIDE_READY = Boolean(process.env.ANTHROPIC_API_KEY);
if (!GUIDE_READY) console.warn("⚠ .env 파일에 ANTHROPIC_API_KEY가 없어서 챗봇이 대답하지 못합니다.");
if (!process.env.KAKAO_REST_API_KEY) console.warn("⚠ .env 파일에 KAKAO_REST_API_KEY가 없어서 카카오 로그인은 '준비 중'으로 보입니다.");
const claude = new Anthropic(); // reads ANTHROPIC_API_KEY from .env

// Trust boundary: 다른 사이트의 페이지는 text/plain·form 형식으로만 사전 확인(preflight) 없이 POST할 수 있음.
// JSON만 받으면 남의 사이트가 방문자 브라우저로 해설사 몫을 써 버리지 못함 (이 서버는 CORS 허락을 내주지 않음)
export const isJson = (type) => /^application\/json\s*(;|$)/i.test(type ?? "");

// Trust boundary: only plain file names under /images, so no "../" path can escape the folder.
export const IMAGE_PATH = /^\/images\/[\w-]+\.webp$/;

const SAFE = { "x-content-type-options": "nosniff", "referrer-policy": "same-origin" };
function send(res, status, data, extra = {}) {
  res.writeHead(status, { ...SAFE, ...extra, "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}
// 파일을 다 읽은 뒤에 머리를 보냄: 읽다 실패하면 아직 아무것도 안 보냈으니 500으로 답할 수 있음
async function sendFile(res, file, type) {
  const body = await readFile(new URL(file, import.meta.url));
  res.writeHead(200, { ...SAFE, "content-type": type, "cache-control": "no-cache" });
  res.end(body);
}

// 대화 이어 가기(previousId)는 그 대화를 시작한 브라우저만: 남의 대화 번호를 넣어도 이어지지 않게
// shortcut: memory-only, a restart forgets owners and conversations just start fresh; move to a store when running more than one server.
// Claude는 대화를 기억하지 않으니 서버가 주고받은 글을 들고 있다가 매번 다시 보냄(생각 블록은 빼고 글만)
const owners = new Map(); // 대화 번호 → { sid: 브라우저 표, messages: 지난 물음과 답 }
export function ownedPrevious(previousId, sid) {
  return previousId != null && owners.get(previousId)?.sid === sid ? previousId : null;
}
export const historyOf = (id) => owners.get(id)?.messages ?? [];
// 사진은 대화당 수백 KB라, 사진을 든 대화는 최근 200개만 사진째 두고 그보다 오래되면 사진만 글로 바꿔 메모리를 지킴
const hasImage = (m) => Array.isArray(m.content) && m.content.some((b) => b.type === "image");
const withPhoto = []; // 사진을 든 대화 번호, 오래된 순 (이미 잊힌 번호가 섞여도 무방)
export function remember(id, sid, messages = []) {
  owners.set(id, { sid, messages });
  if (owners.size > 5000) owners.delete(owners.keys().next().value); // 가장 오래된 것부터 잊음
  if (!messages.some(hasImage)) return;
  withPhoto.push(id);
  while (withPhoto.length > 200) {
    const old = owners.get(withPhoto.shift());
    if (old) old.messages = old.messages.map((m) => hasImage(m)
      ? { ...m, content: m.content.map((b) => (b.type === "image" ? { type: "text", text: "(앞서 보낸 사진은 이제 볼 수 없음)" } : b)) } : m);
  }
}
const SID = /(?:^|;\s*)gbg_sid=([\w-]{36})(?:;|$)/;

// 카카오 로그인 (REST API 방식: 브라우저 → 카카오 → 이 서버가 코드를 토큰으로 바꿔 닉네임만 받음)
// 열쇠는 .env에: KAKAO_REST_API_KEY(필수), KAKAO_CLIENT_SECRET(카카오에서 켰을 때만), KAKAO_REDIRECT_URI(배포 주소)
// 리다이렉트 주소는 요청의 Host 머리에서 만들지 않음: 남이 꾸민 Host로 코드를 엉뚱한 곳에 보내게 할 수 있어서
const KAKAO_KEY = process.env.KAKAO_REST_API_KEY;
const KAKAO_SECRET = process.env.KAKAO_CLIENT_SECRET;
const KAKAO_REDIRECT = process.env.KAKAO_REDIRECT_URI || `http://localhost:${process.env.PORT ?? 3000}/auth/kakao/callback`;
const SECURE = KAKAO_REDIRECT.startsWith("https:") ? "; Secure" : ""; // https로 띄우면 쿠키도 https로만
const WEEK = 7 * 864e5;

export function readCookie(header, name) {
  for (const part of (header ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}
// fresh: 카카오가 이 브라우저를 기억해도 아이디·비밀번호 칸을 다시 띄움(prompt=login). 시연이나 다른 계정으로 바꿀 때
export const kakaoAuthorizeUrl = (state, clientId = KAKAO_KEY, redirectUri = KAKAO_REDIRECT, fresh = false) =>
  "https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: redirectUri, state, ...(fresh && { prompt: "login" }) });
// 닉네임 동의를 안 했거나 비어 있으면 '손님'. 화면 머리띠에 들어가므로 길이를 묶음
export const nicknameOf = (me) => (me?.kakao_account?.profile?.nickname ?? me?.properties?.nickname ?? "").trim().slice(0, 20) || "손님";

async function kakaoUser(code) {
  const token = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: KAKAO_KEY, redirect_uri: KAKAO_REDIRECT, code, ...(KAKAO_SECRET ? { client_secret: KAKAO_SECRET } : {}) }),
    signal: AbortSignal.timeout(10_000),
  }).then((r) => r.json());
  if (!token.access_token) throw new Error(`kakao token: ${token.error_code ?? token.error ?? "no token"}`); // 토큰 원문은 남기지 않음
  const me = await fetch("https://kapi.kakao.com/v2/user/me", {
    headers: { authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(10_000),
  }).then((r) => r.json());
  if (me.id == null) throw new Error("kakao user: no id");
  return { id: String(me.id), nickname: nicknameOf(me) }; // 카카오 토큰은 더 쓸 일이 없어 담아 두지 않음
}

// 작은 파일 저장소(store/db.json): 서버를 다시 켜도 로그인과 계정별 행차 기록이 남게
// users: 로그인 표(gbg_user 쿠키) → { id, nickname, exp }, progress: 카카오 회원번호 → { seen, skipped, doneAt, at }
// shortcut: one JSON file for one server; move to a real database when running more than one server or many users.
const STORE_DIR = new URL("./store/", import.meta.url), STORE = new URL("db.json", STORE_DIR);
const db = { users: {}, progress: {} };
try {
  const saved = JSON.parse(await readFile(STORE, "utf8"));
  for (const [t, u] of Object.entries(saved.users ?? {})) if (u?.exp > Date.now()) db.users[t] = u; // 만료된 표는 버림
  Object.assign(db.progress, saved.progress ?? {});
} catch {} // 처음 켤 때는 파일이 없음
let saving = Promise.resolve();
function persist() { // 한 번에 하나씩, 임시 파일에 다 쓴 뒤 바꿔 끼워 파일이 반쯤 쓰인 채로 남지 않게
  saving = saving.then(async () => {
    await mkdir(STORE_DIR, { recursive: true });
    const tmp = new URL("db.json.tmp", STORE_DIR);
    await writeFile(tmp, JSON.stringify(db));
    await rename(tmp, STORE);
  }).catch((e) => console.error("store:", e.message));
}
const TOKEN = /^[\w-]{36}$/; // 우리가 낸 표(UUID) 모양만: '__proto__' 같은 이름으로 저장소를 건드리지 못하게
function userOf(req) {
  const t = readCookie(req.headers.cookie, "gbg_user");
  const u = t && TOKEN.test(t) ? db.users[t] : null;
  if (u && u.exp > Date.now()) return u;
  if (u) { delete db.users[t]; persist(); }
  return null;
}

// 브라우저가 보낸 행차 기록을 다듬음: 전각 번호만, 겹침 없이, 시각은 그럴듯한 값만. 이상하면 null
export function cleanProgress(p, count, now = Date.now()) {
  if (!p || typeof p !== "object") return null;
  const ids = (a) => Array.isArray(a) ? [...new Set(a.filter((i) => Number.isInteger(i) && i >= 0 && i < count))] : null;
  const seen = ids(p.seen), skipped = ids(p.skipped);
  if (!seen || !skipped) return null;
  const okTime = (t) => Number.isFinite(t) && t > 0 && t <= now + 864e5;
  return { seen, skipped: skipped.filter((i) => !seen.includes(i)), startedAt: okTime(p.startedAt) ? p.startedAt : null,
    doneAt: okTime(p.doneAt) ? p.doneAt : null, at: okTime(p.at) ? p.at : now };
}

// 요청 본문(JSON)을 읽음. 조각마다 따로 글자로 바꾸면 조각 경계에 걸친 한글(3바이트)이 깨지므로, 이어서 풀도록 맡김
async function readJson(req, max) {
  req.setEncoding("utf8");
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > max) return { tooBig: true };
  }
  try { return { body: JSON.parse(raw) }; } catch { return { body: null }; }
}
function redirect(res, to, cookies = []) {
  res.writeHead(302, { ...SAFE, location: to, "cache-control": "no-store", ...(cookies.length ? { "set-cookie": cookies } : {}) });
  res.end();
}

const server = http.createServer(async (req, res) => {
  try {
    // 공유 링크에 ?utm=… 같은 꼬리가 붙어도 첫 페이지가 열리게 경로만 비교
    if (req.method === "GET" && req.url.split("?")[0] === "/") return await sendFile(res, "./index.html", "text/html; charset=utf-8");
    // 발표용 콘솔: 앱과 같은 주소여야 시연 도구가 화면 안 앱을 움직일 수 있음
    if (req.method === "GET" && req.url.split("?")[0] === "/console") return await sendFile(res, "./console.html", "text/html; charset=utf-8");
    // 오프라인 대비 서비스 워커: 늘 새 판을 받도록 캐시하지 않음
    if (req.method === "GET" && req.url === "/sw.js") return await sendFile(res, "./sw.js", "text/javascript; charset=utf-8");
    // 해설사가 대답할 수 있는지: 화면이 묻기 전에 미리 '자리 비움'을 보이게
    if (req.method === "GET" && req.url === "/api/guide") return send(res, 200, { ready: GUIDE_READY });
    if (req.method === "GET" && IMAGE_PATH.test(req.url)) {
      let img;
      try { img = await readFile(new URL("." + req.url, import.meta.url)); } catch { return send(res, 404, { error: "없는 이미지입니다." }); }
      res.writeHead(200, { ...SAFE, "content-type": "image/webp", "cache-control": "public, max-age=86400" });
      return res.end(img);
    }
    const path = req.url.split("?")[0];
    // 화면이 묻는 것: 카카오 로그인을 쓸 수 있는지, 지금 누구인지
    if (req.method === "GET" && path === "/api/me") {
      const u = userOf(req);
      return send(res, 200, { kakao: Boolean(KAKAO_KEY), user: u && { nickname: u.nickname } }, { "cache-control": "no-store" });
    }
    if (req.method === "GET" && path === "/auth/kakao") {
      if (!KAKAO_KEY) return redirect(res, "/?login=off#login");
      // state: 카카오에서 돌아온 요청이 이 브라우저가 시작한 로그인인지 확인하는 일회용 표
      const state = randomUUID();
      const fresh = new URL(req.url, "http://localhost").searchParams.has("fresh");
      return redirect(res, kakaoAuthorizeUrl(state, KAKAO_KEY, KAKAO_REDIRECT, fresh), [`gbg_oauth=${state}; Path=/auth; HttpOnly; SameSite=Lax; Max-Age=600${SECURE}`]);
    }
    if (req.method === "GET" && path === "/auth/kakao/callback") {
      const q = new URL(req.url, "http://localhost").searchParams;
      const clear = `gbg_oauth=; Path=/auth; HttpOnly; SameSite=Lax; Max-Age=0${SECURE}`;
      const state = readCookie(req.headers.cookie, "gbg_oauth");
      if (q.get("error")) return redirect(res, "/?login=cancel#login", [clear]); // 동의 화면에서 취소
      if (!q.get("code") || !state || q.get("state") !== state) return redirect(res, "/?login=fail#login", [clear]); // 표가 안 맞으면 남이 꾸민 요청일 수 있음
      let u;
      try { u = await kakaoUser(q.get("code")); } catch (e) { console.error(e.message); return redirect(res, "/?login=fail#login", [clear]); }
      const t = randomUUID();
      db.users[t] = { ...u, exp: Date.now() + WEEK };
      const tokens = Object.keys(db.users);
      if (tokens.length > 5000) delete db.users[tokens[0]]; // 가장 오래된 것부터 잊음
      persist();
      return redirect(res, "/?login=kakao#route", [clear, `gbg_user=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${WEEK / 1000}${SECURE}`]);
    }
    if (req.method === "POST" && path === "/auth/logout") {
      if (!isJson(req.headers["content-type"])) return send(res, 415, { error: "앱 화면에서만 받사옵니다." });
      const t = readCookie(req.headers.cookie, "gbg_user");
      if (t && TOKEN.test(t) && db.users[t]) { delete db.users[t]; persist(); }
      return send(res, 200, { ok: true }, { "set-cookie": `gbg_user=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${SECURE}` });
    }
    // 계정별 행차 기록: 로그인한 사람의 기록을 서버에도 두어 다른 기기에서도 이어 보고 이수증을 받게
    if (path === "/api/progress") {
      const u = userOf(req);
      if (!u) return send(res, 401, { error: "로그인하신 분만 쓰실 수 있사옵니다." });
      if (req.method === "GET") return send(res, 200, { progress: db.progress[u.id] ?? null }, { "cache-control": "no-store" });
      if (req.method !== "PUT") return send(res, 405, { error: "받을 수 없는 요청이옵니다." });
      if (!isJson(req.headers["content-type"])) return send(res, 415, { error: "앱 화면에서만 받사옵니다." });
      const { body, tooBig } = await readJson(req, 2000);
      if (tooBig) return send(res, 413, { error: "행차 기록이 너무 크옵니다." });
      const p = cleanProgress(body, STOPS.length);
      if (!p) return send(res, 400, { error: "행차 기록이 올바르지 않사옵니다." });
      db.progress[u.id] = p;
      persist();
      return send(res, 200, { ok: true });
    }
    if (req.method !== "POST" || req.url !== "/api/chat") return send(res, 404, { error: "없는 주소입니다." });
    if (!isJson(req.headers["content-type"])) return send(res, 415, { error: "하문은 앱 화면에서만 받사옵니다." });

    const { body, tooBig } = await readJson(req, MAX_IMAGE + 5000); // 사진이 함께 올 수 있음
    if (tooBig) return send(res, 413, { error: "하문이 너무 길어 받들 수 없사옵니다." });
    const error = validate(body);
    if (error) return send(res, 400, { error });
    // 열쇠가 없으면 다시 물어도 소용없으니, 재시도 대신 설명 보기로 안내(클라이언트는 503이면 재시도 버튼을 숨김)
    const limited = allow(clientIp(req.socket.remoteAddress, req.headers["x-forwarded-for"]));
    if (limited === "minute") return send(res, 429, { error: "하문이 너무 잦사옵니다. 한 숨 돌리시고 잠시 뒤에 다시 하문해 주시옵소서." });
    // 503: 오늘은 다시 물어도 같으니 화면이 재시도 버튼 대신 동선 안내를 보임
    if (limited === "visitor") return send(res, 503, { error: "오늘 하문하실 몫을 다 쓰셨사옵니다. 내일 다시 하문해 주시옵소서. 전각 설명은 동선에서 보실 수 있사옵니다." });
    if (limited === "day") return send(res, 503, { error: "해설사가 오늘 아뢸 몫을 다하였사옵니다. 내일 다시 하문해 주시옵소서. 전각 설명은 동선에서 보실 수 있사옵니다." });
    if (!GUIDE_READY) return send(res, 503, { error: "해설사가 오늘은 자리를 비웠사옵니다. 전각 설명은 동선에서 보실 수 있사옵니다." });

    const sid = (req.headers.cookie ?? "").match(SID)?.[1] ?? randomUUID();
    const previousId = ownedPrevious(body.previousId, sid);
    const before = previousId ? historyOf(previousId) : [];
    const past = before.length >= MAX_TURNS * 2 ? [] : before;
    const asked = body.message.trim();
    const content = body.image
      ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: body.image } }, { type: "text", text: asked }]
      : asked;
    const messages = [...past, { role: "user", content }];
    const reply = await claude.beta.messages.create({
      model: MODEL,
      max_tokens: MAX_OUTPUT,
      output_config: { effort: "low" }, // 짧은 안내 대화라 깊은 생각이 필요 없음
      // 긴 자료는 캐시하고, 사람마다 다른 호칭만 그 뒤에 붙임(호칭이 바뀌어도 캐시가 그대로 맞게)
      system: [
        { type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } },
        { type: "text", text: `관람객 호칭: ${body.title ?? "대감"}` },
      ],
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // 안전 판단으로 답을 거절하면 서버가 알맞은 다른 모델로 다시 답함
      messages,
    });
    const text = reply.stop_reason === "refusal"
      ? "그 물음에는 아뢸 수 없사옵니다. 경복궁 이야기로 다시 하문해 주시옵소서."
      : reply.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim() || "답을 짓지 못하였사옵니다. 다시 하문해 주시옵소서.";
    const id = randomUUID();
    if (previousId) owners.delete(previousId); // 다음 물음은 새 번호로 이어 가니 옛 번호는 버림
    remember(id, sid, [...messages, { role: "assistant", content: text }]);
    send(res, 200, { text, id }, { "set-cookie": `gbg_sid=${sid}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=86400` });
  } catch (e) {
    console.error(e);
    // 이미 답을 보내기 시작했으면 머리를 다시 쓸 수 없음: 여기서 또 던지면 처리 안 된 오류로 서버 전체가 멈춤
    if (res.headersSent) return void res.destroy();
    send(res, 500, { error: "해설사가 잠시 답을 올리지 못하였사옵니다. 잠시 뒤 다시 하문해 주시옵소서." });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT ?? 3000;
  server.listen(port, () => console.log(`경복궁 안내:http://localhost:${port}`));
}
