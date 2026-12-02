import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

// shortcut: free-tier model availability isn't documented; override with GEMINI_MODEL if this one is rejected.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

const facts = await readFile(new URL("./data/gyeongbokgung.md", import.meta.url), "utf8");
const SYSTEM = `당신은 경복궁 안내 앱 '궁금하궁'의 해설사 챗봇입니다. 관람객을 "전하"로 모시고, 사극 말투("~하옵니다", "~이옵니다")로 짧게(3~6문장) 대답하세요.
- 길 안내와 찾아볼 것은 말투보다 분명함이 먼저입니다. 장소 이름과 방향은 짧고 정확하게 쓰세요.
- 질문 앞에 "[○○에 대한 물음]"이 붙어 있으면 그 전각에 대한 질문으로 이해하세요.
- 아래 자료를 우선으로 대답하고, 자료에 없는 사실은 지어내지 마세요. 모르면 모른다고 하세요.
- 운영 시간, 요금, 예약처럼 바뀔 수 있는 정보에는 "[확인 필요]"를 붙이세요.
- 경복궁·주변 관람과 관계없는 질문에는 경복궁 이야기로 정중히 돌려 주세요.

${facts}`;

// Trust boundary: the browser sends these; keep them small and well-formed.
export function validate(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 500) return "하문은 한 자에서 오백 자 사이로 적어 주시옵소서.";
  if (body.previousId != null && !/^[\w-]{1,200}$/.test(body.previousId)) return "대화 정보가 올바르지 않습니다.";
  return null;
}

if (!process.env.GEMINI_API_KEY) console.warn("⚠ .env 파일에 GEMINI_API_KEY가 없어서 챗봇이 대답하지 못합니다.");
const ai = new GoogleGenAI({}); // reads GEMINI_API_KEY from .env

// Trust boundary: only plain file names under /images, so no "../" path can escape the folder.
export const IMAGE_PATH = /^\/images\/[\w-]+\.webp$/;

function send(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    // 공유 링크에 ?utm=… 같은 꼬리가 붙어도 첫 페이지가 열리게 경로만 비교
    if (req.method === "GET" && req.url.split("?")[0] === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(await readFile(new URL("./index.html", import.meta.url)));
    }
    if (req.method === "GET" && IMAGE_PATH.test(req.url)) {
      let img;
      try { img = await readFile(new URL("." + req.url, import.meta.url)); } catch { return send(res, 404, { error: "없는 이미지입니다." }); }
      res.writeHead(200, { "content-type": "image/webp", "cache-control": "public, max-age=86400" });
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
    if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: "해설사가 오늘은 자리를 비웠사옵니다. 전각 설명은 동선에서 보실 수 있사옵니다." });

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: body.message.trim(),
      system_instruction: SYSTEM, // not carried over by previous_interaction_id, so sent every turn
      ...(body.previousId ? { previous_interaction_id: body.previousId } : {}),
    });
    send(res, 200, { text: interaction.output_text ?? "답을 짓지 못하였사옵니다. 다시 하문해 주시옵소서.", id: interaction.id });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "해설사가 잠시 답을 올리지 못하였사옵니다. 잠시 뒤 다시 하문해 주시옵소서." });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT ?? 3000;
  server.listen(port, () => console.log(`경복궁 안내:http://localhost:${port}`));
}
