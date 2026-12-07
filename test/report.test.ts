import assert from "node:assert/strict";
import { test } from "node:test";
import { LineReader, assemble, concerns, filler, parseLine } from "../shared/report.ts";

const SAMPLE = `TAGLINE: Relocation, consolidation and one missing box
KPI: Boxes packed | 63 | 0 | all-time high
KPI: Boxes still unopened | 11 | 0 | under review
KPI: Savings, indexed | 52 | 100 | as forecast
CHAIR: 2026 was a year of transition for Arjun plc. I would like to thank the kitchen, which is excellent.
RISK: Exposure to a landlord who replies to messages once a quarter.
RISK: The box marked "misc" may contain anything.
RISK: Every delivery app has learned the new address.
OUTLOOK: The board is targeting growth in 2027, beginning with a second chair for guests.
AUDIT: In our opinion the accounts are true and fair, except for the toolbox described as "somewhere safe".`;

test("a complete report assembles from its lines", () => {
  const lines = SAMPLE.split("\n").map(parseLine);
  assert.ok(lines.every(Boolean));
  const report = assemble(lines.filter((line) => line !== null));
  assert.ok(report);
  assert.equal(report.kpis.length, 3);
  assert.deepEqual(report.kpis[2], { label: "Savings, indexed", value: "52", prior: "100", note: "as forecast" });
  assert.equal(report.risks.length, 3);
  assert.deepEqual(filler(report), []);
});

test("lines survive being split across stream chunks", () => {
  const reader = new LineReader();
  const got = [];
  for (let i = 0; i < SAMPLE.length; i += 7) got.push(...reader.feed(SAMPLE.slice(i, i + 7)));
  got.push(...reader.flush());
  assert.equal(got.length, 10);
  assert.ok(assemble(got));
});

test("markdown decoration and stray prose are tolerated", () => {
  assert.deepEqual(parseLine("**TAGLINE:** A quiet year"), { kind: "tagline", text: "A quiet year" });
  assert.deepEqual(parseLine("- RISK: The kettle."), { kind: "risk", text: "The kettle." });
  assert.equal(parseLine("Here is your report:"), null);
  assert.equal(parseLine("KPI: Only | two"), null);
});

test("quotes are only stripped when they wrap the whole field", () => {
  assert.deepEqual(parseLine('TAGLINE: "A quiet year"'), { kind: "tagline", text: "A quiet year" });
  const kpi = parseLine("KPI: Documents in the folder | 47 | 22 | 'final v3' is not final");
  assert.equal(kpi?.kind === "kpi" && kpi.kpi.note, "'final v3' is not final");
  assert.deepEqual(parseLine('RISK: "final v3" and "final v4" both exist.'), { kind: "risk", text: '"final v3" and "final v4" both exist.' });
});

test("an incomplete report is rejected", () => {
  const lines = SAMPLE.split("\n").slice(0, 6).map(parseLine);
  assert.equal(assemble(lines.filter((line) => line !== null)), null);
});

test("filler words and exclamation marks are flagged", () => {
  const lines = SAMPLE.replace("which is excellent.", "which made the journey worthwhile!").split("\n").map(parseLine);
  const report = assemble(lines.filter((line) => line !== null));
  assert.ok(report);
  assert.equal(filler(report).length, 2);
});

test("two habitual tics are trimmed", () => {
  assert.deepEqual(parseLine("CHAIR: I thank the room for its patience."), { kind: "chair", text: "I thank the room." });
  assert.deepEqual(parseLine("RISK: The bin has never once been emptied."), { kind: "risk", text: "The bin has never been emptied." });
});

test("invented people and lazy figures are caught, but people named in the answers are not", () => {
  const lines = SAMPLE.split("\n")
    .map(parseLine)
    .filter((line) => line !== null);
  const report = assemble(lines);
  assert.ok(report);
  assert.deepEqual(concerns(report, { time: "Moving house", wrong: "Money" }), ["invented landlord", "several figures new in 2026"]);
  const withMother = { ...report, chair: `${report.chair} My mother helped.` };
  assert.ok(concerns(withMother, { time: "Moving house", wrong: "Money" }).includes("invented mother"));
  const withLandlord = { ...report, risks: ["The landlord replies once a quarter.", ...report.risks.slice(1)] };
  assert.ok(!concerns(withLandlord, { time: "Work", wrong: "My landlord" }).some((c) => c.includes("landlord")));
});
