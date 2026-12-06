import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate, allow, IMAGE_PATH, readStops, stopFacts, ownedPrevious, remember } from "./server.js";

test("the guide reads the same ten stops the screen shows", () => {
  const stops = readStops(readFileSync(new URL("./index.html", import.meta.url), "utf8"));
  assert.equal(stops.length, 10);
  assert.ok(stops.every((s) => s.name && s.body && s.find));
  assert.ok(stops.every((s) => s.src?.length === 2 && s.src[1].startsWith("https://")), "every stop cites a source");
  const text = stopFacts(stops);
  assert.ok(text.includes("10. 집옥재") && text.includes(stops[9].body));
});

test("a conversation continues only for the browser that started it", () => {
  remember("conv-1", "sid-a");
  assert.equal(ownedPrevious("conv-1", "sid-a"), "conv-1");
  assert.equal(ownedPrevious("conv-1", "sid-b"), null); // 남의 대화 번호는 새 대화로
  assert.equal(ownedPrevious("unknown", "sid-a"), null);
  assert.equal(ownedPrevious(null, "sid-a"), null);
});

test("allow caps each visitor at 8 chat calls a minute", () => {
  const t = Date.parse("2026-12-02T10:00:00Z");
  for (let i = 0; i < 8; i++) assert.equal(allow("1.1.1.1", t + i), null);
  assert.equal(allow("1.1.1.1", t + 9), "minute");
  assert.equal(allow("2.2.2.2", t + 9), null); // 다른 사람은 막히지 않음
  assert.equal(allow("1.1.1.1", t + 61_000), null); // 1분 뒤 풀림
});

test("IMAGE_PATH allows plain webp names and blocks escapes", () => {
  assert.ok(IMAGE_PATH.test("/images/king.webp"));
  assert.ok(!IMAGE_PATH.test("/images/../server.js"));
  assert.ok(!IMAGE_PATH.test("/images/..%2F.env.webp"));
  assert.ok(!IMAGE_PATH.test("/images/king.webp?x=1"));
});

test("validate accepts a normal message", () => {
  assert.equal(validate({ message: "근정전이 뭐야?" }), null);
  assert.equal(validate({ message: "더 알려줘", previousId: "abc_123-x" }), null);
});

test("validate rejects bad input", () => {
  assert.ok(validate(null));
  assert.ok(validate({ message: "   " }));
  assert.ok(validate({ message: "a".repeat(501) }));
  assert.ok(validate({ message: "hi", previousId: "../etc" }));
});
