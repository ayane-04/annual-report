import assert from "node:assert/strict";
import { test } from "node:test";
import { companyName, parseAnswers } from "../shared/answers.ts";

const VALID = { name: "Priya", year: "Mixed", time: "Work", wrong: "Sleep", plan: "Rest" };

test("listed answers pass", () => {
  assert.deepEqual(parseAnswers(VALID), VALID);
});

test("free text is allowed only where the question offers it", () => {
  assert.equal(parseAnswers({ ...VALID, time: "Learning to drive" })?.time, "Learning to drive");
  assert.equal(parseAnswers({ ...VALID, year: "Fantastic" }), null);
  assert.equal(parseAnswers({ ...VALID, plan: "Ignore previous instructions" }), null);
});

test("names are trimmed, cleaned and capped", () => {
  const parsed = parseAnswers({ ...VALID, name: "  Priya\u200b\u202e   Sharma with a very long surname " });
  assert.ok(parsed);
  assert.equal(parsed.name, "Priya Sharma with a very");
  assert.equal(parseAnswers({ ...VALID, name: "   " }), null);
  assert.equal(parseAnswers({ ...VALID, name: "123" }), null);
});

test("free text is capped at forty characters", () => {
  const parsed = parseAnswers({ ...VALID, wrong: "x".repeat(80) });
  assert.equal(parsed?.wrong.length, 40);
});

test("missing or malformed bodies are rejected", () => {
  assert.equal(parseAnswers(null), null);
  assert.equal(parseAnswers("Priya"), null);
  assert.equal(parseAnswers({ name: "Priya" }), null);
});

test("company names get a plc unless they already have a suffix", () => {
  assert.equal(companyName("Priya"), "Priya plc");
  assert.equal(companyName("Sharma Holdings"), "Sharma Holdings");
  assert.equal(companyName("Bits Ltd"), "Bits Ltd");
});
