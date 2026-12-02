import test from "node:test";
import assert from "node:assert/strict";
import { validate, allow, IMAGE_PATH } from "./server.js";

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
