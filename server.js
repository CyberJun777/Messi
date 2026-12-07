import http from "node:http";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

// shortcut: free-tier model availability isn't documented; override with GEMINI_MODEL if this one is rejected.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const MAX_OUTPUT = 700; // 3~6문장이면 넉넉함: 긴 답으로 요금이 새지 않게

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
const SYSTEM = `당신은 경복궁 안내 앱 '궁금하궁'의 해설사 챗봇입니다. 관람객을 "전하"로 모시고, 사극 말투("~하옵니다", "~이옵니다")로 짧게(3~6문장) 대답하세요.
- 길 안내와 찾아볼 것은 말투보다 분명함이 먼저입니다. 장소 이름과 방향은 짧고 정확하게 쓰세요.
- 질문 앞에 "[○○에 대한 물음]"이 붙어 있으면 그 전각에 대한 질문으로 이해하세요.
- 아래 자료를 우선으로 대답하고, 자료에 없는 사실은 지어내지 마세요. 자료로 답할 수 없으면 "자료에 없어 확실히 아뢸 수 없사옵니다"라고 밝히고 현장 안내판이나 공식 사이트를 권하세요.
- 운영 시간, 요금, 예약처럼 바뀔 수 있는 정보에는 "[확인 필요]"를 붙이세요.
- 경복궁·주변 관람과 관계없는 질문에는 경복궁 이야기로 정중히 돌려 주세요.

${facts}

## 앱 동선 열 곳 (앱 화면과 같은 설명)
${stopFacts(STOPS)}`;

// Trust boundary: the browser sends these; keep them small and well-formed.
export function validate(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 500) return "하문은 한 자에서 오백 자 사이로 적어 주시옵소서.";
  if (body.previousId != null && !/^[\w-]{1,200}$/.test(body.previousId)) return "대화 정보가 올바르지 않사옵니다.";
  return null;
}

// 요금 방패: 한 사람(IP)당 1분에 8번, 서버 전체 하루 500번까지만 Gemini를 부름
// shortcut: memory-only and keyed on the socket address; behind a proxy every visitor shares one IP, so read a trusted forwarded header there.
const PER_MIN = 8, PER_DAY = 500;
const hits = new Map();
let day = { date: "", count: 0 };
export function allow(ip, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, count: 0 };
  if (day.count >= PER_DAY) return "day";
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MIN) { hits.set(ip, recent); return "minute"; }
  recent.push(now);
  hits.set(ip, recent);
  day.count++;
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] >= 60_000) hits.delete(k); // 오래된 방문자 정리
  return null;
}

if (!process.env.GEMINI_API_KEY) console.warn("⚠ .env 파일에 GEMINI_API_KEY가 없어서 챗봇이 대답하지 못합니다.");
const ai = new GoogleGenAI({}); // reads GEMINI_API_KEY from .env

// Trust boundary: only plain file names under /images, so no "../" path can escape the folder.
export const IMAGE_PATH = /^\/images\/[\w-]+\.webp$/;

const SAFE = { "x-content-type-options": "nosniff", "referrer-policy": "same-origin" };
function send(res, status, data, extra = {}) {
  res.writeHead(status, { ...SAFE, ...extra, "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

// 대화 이어 가기(previousId)는 그 대화를 시작한 브라우저만: 남의 대화 번호를 넣어도 이어지지 않게
// shortcut: memory-only, a restart forgets owners and conversations just start fresh; move to a store when running more than one server.
const owners = new Map(); // 대화 번호 → 브라우저 표(sid)
export function ownedPrevious(previousId, sid) {
  return previousId != null && owners.get(previousId) === sid ? previousId : null;
}
export function remember(id, sid) {
  owners.set(id, sid);
  if (owners.size > 5000) owners.delete(owners.keys().next().value); // 가장 오래된 것부터 잊음
}
const SID = /(?:^|;\s*)gbg_sid=([\w-]{36})(?:;|$)/;

const server = http.createServer(async (req, res) => {
  try {
    // 공유 링크에 ?utm=… 같은 꼬리가 붙어도 첫 페이지가 열리게 경로만 비교
    if (req.method === "GET" && req.url.split("?")[0] === "/") {
      res.writeHead(200, { ...SAFE, "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" });
      return res.end(await readFile(new URL("./index.html", import.meta.url)));
    }
    // 발표용 콘솔: 앱과 같은 주소여야 시연 도구가 화면 안 앱을 움직일 수 있음
    if (req.method === "GET" && req.url.split("?")[0] === "/console") {
      res.writeHead(200, { ...SAFE, "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" });
      return res.end(await readFile(new URL("./console.html", import.meta.url)));
    }
    // 오프라인 대비 서비스 워커: 늘 새 판을 받도록 캐시하지 않음
    if (req.method === "GET" && req.url === "/sw.js") {
      res.writeHead(200, { ...SAFE, "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" });
      return res.end(await readFile(new URL("./sw.js", import.meta.url)));
    }
    // 해설사가 대답할 수 있는지: 화면이 묻기 전에 미리 '자리 비움'을 보이게
    if (req.method === "GET" && req.url === "/api/guide") return send(res, 200, { ready: Boolean(process.env.GEMINI_API_KEY) });
    if (req.method === "GET" && IMAGE_PATH.test(req.url)) {
      let img;
      try { img = await readFile(new URL("." + req.url, import.meta.url)); } catch { return send(res, 404, { error: "없는 이미지입니다." }); }
      res.writeHead(200, { ...SAFE, "content-type": "image/webp", "cache-control": "public, max-age=86400" });
      return res.end(img);
    }
    if (req.method !== "POST" || req.url !== "/api/chat") return send(res, 404, { error: "없는 주소입니다." });

    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 5000) return send(res, 413, { error: "하문이 너무 길어 받들 수 없사옵니다." });
    }
    let body = null;
    try { body = JSON.parse(raw); } catch {}
    const error = validate(body);
    if (error) return send(res, 400, { error });
    // 열쇠가 없으면 다시 물어도 소용없으니, 재시도 대신 설명 보기로 안내(클라이언트는 503이면 재시도 버튼을 숨김)
    const limited = allow(req.socket.remoteAddress ?? "?");
    if (limited === "minute") return send(res, 429, { error: "하문이 너무 잦사옵니다. 한 숨 돌리시고 잠시 뒤에 다시 하문해 주시옵소서." });
    if (limited === "day") return send(res, 503, { error: "해설사가 오늘 아뢸 몫을 다하였사옵니다. 내일 다시 하문해 주시옵소서. 전각 설명은 동선에서 보실 수 있사옵니다." });
    if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: "해설사가 오늘은 자리를 비웠사옵니다. 전각 설명은 동선에서 보실 수 있사옵니다." });

    const sid = (req.headers.cookie ?? "").match(SID)?.[1] ?? randomUUID();
    const previousId = ownedPrevious(body.previousId, sid);
    const interaction = await ai.interactions.create({
      model: MODEL,
      input: body.message.trim(),
      system_instruction: SYSTEM, // not carried over by previous_interaction_id, so sent every turn
      generation_config: { max_output_tokens: MAX_OUTPUT }, // interaction-scoped too
      ...(previousId ? { previous_interaction_id: previousId } : {}),
    });
    remember(interaction.id, sid);
    send(res, 200, { text: interaction.output_text ?? "답을 짓지 못하였사옵니다. 다시 하문해 주시옵소서.", id: interaction.id },
      { "set-cookie": `gbg_sid=${sid}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=86400` });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "해설사가 잠시 답을 올리지 못하였사옵니다. 잠시 뒤 다시 하문해 주시옵소서." });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT ?? 3000;
  server.listen(port, () => console.log(`경복궁 안내:http://localhost:${port}`));
}
