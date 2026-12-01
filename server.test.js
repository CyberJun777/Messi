import test from "node:test";
import assert from "node:assert/strict";
import { validate, IMAGE_PATH } from "./server.js";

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
