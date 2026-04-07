import test from "node:test";
import assert from "node:assert/strict";

import { createPageIndex, estimateConfidence, searchIndex } from "../server/page-index.mjs";

const index = createPageIndex();

test("finds shipping guidance for delivery question", () => {
  const results = searchIndex("How long does standard shipping take?", index);

  assert.equal(results[0].id, "PAGE-101");
  assert.ok(results[0].score > 0);
});

test("finds returns guidance for refund question", () => {
  const results = searchIndex("When do I get my refund after a return?", index);

  assert.equal(results[0].id, "PAGE-102");
});

test("confidence drops to zero when nothing matches", () => {
  const results = searchIndex("Can you debug my wifi router?", index);
  const confidence = estimateConfidence(results);

  assert.equal(results.length, 0);
  assert.equal(confidence, 0);
});
