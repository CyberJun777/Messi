import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

// shortcut: free-tier model availability isn't documented; override with GEMINI_MODEL if this one is rejected.
const MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

const facts = await readFile(new URL("./data/gyeongbokgung.md", import.meta.url), "utf8");
const SYSTEM = `당신은 경복궁 안내 앱 '궁금하궁'의 해설사 챗봇입니다. 한국어로 친절하고 짧게(3~6문장) 대답하세요.
- 아래 자료를 우선으로 대답하고, 자료에 없는 사실은 지어내지 마세요. 모르면 모른다고 하세요.
- 운영 시간, 요금, 예약처럼 바뀔 수 있는 정보에는 "[확인 필요]"를 붙이세요.
- 경복궁·주변 관람과 관계없는 질문에는 경복궁 이야기로 정중히 돌려 주세요.

${facts}`;

// Trust boundary: the browser sends these; keep them small and well-formed.
export function validate(body) {
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 500) return "메시지는 1~500자로 보내 주세요.";
  if (body.previousId != null && !/^[\w-]{1,200}$/.test(body.previousId)) return "대화 정보가 올바르지 않습니다.";
  return null;
}

if (!process.env.GEMINI_API_KEY) console.warn("⚠ .env 파일에 GEMINI_API_KEY가 없어서 챗봇이 대답하지 못합니다.");
const ai = new GoogleGenAI({}); // reads GEMINI_API_KEY from .env

function send(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(await readFile(new URL("./index.html", import.meta.url)));
    }
    if (req.method !== "POST" || req.url !== "/api/chat") return send(res, 404, { error: "없는 주소입니다." });

    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 5000) return send(res, 413, { error: "메시지가 너무 깁니다." });
    }
    let body = null;
    try { body = JSON.parse(raw); } catch {}
    const error = validate(body);
    if (error) return send(res, 400, { error });

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: body.message.trim(),
      system_instruction: SYSTEM, // not carried over by previous_interaction_id, so sent every turn
      ...(body.previousId ? { previous_interaction_id: body.previousId } : {}),
    });
    send(res, 200, { text: interaction.output_text ?? "대답을 만들지 못했어요. 다시 물어봐 주세요.", id: interaction.id });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: "지금은 대답할 수 없어요. 잠시 후 다시 시도해 주세요." });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT ?? 3000;
  server.listen(port, () => console.log(`경복궁 안내:http://localhost:${port}`));
}
