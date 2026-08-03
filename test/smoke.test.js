import { test } from "node:test";
import assert from "node:assert/strict";

test("測試環境可執行 ES modules", () => {
  assert.equal(1 + 1, 2);
});
