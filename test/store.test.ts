import assert from "node:assert/strict";
import { test } from "node:test";
import { randomId } from "../server/store.ts";

test("ids use only the unambiguous alphabet and the requested length", () => {
  for (let i = 0; i < 200; i += 1) {
    const id = randomId(12);
    assert.match(id, /^[a-km-np-zA-HJ-NP-Z2-9]{12}$/);
  }
});

test("ids do not repeat in a large sample", () => {
  const seen = new Set(Array.from({ length: 5000 }, () => randomId(12)));
  assert.equal(seen.size, 5000);
});
