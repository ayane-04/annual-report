import assert from "node:assert/strict";
import { test } from "node:test";
import { QUESTIONS, type Answers } from "../shared/answers.ts";
import { briefFor, conversation, examplesFor } from "../shared/prompt.ts";

function every(): Answers[] {
  const [year, time, wrong, plan] = QUESTIONS.map((q) => q.options as readonly string[]);
  const all: Answers[] = [];
  for (const y of year) for (const t of time) for (const w of wrong) for (const p of plan) all.push({ name: "Test", year: y, time: t, wrong: w, plan: p });
  return all;
}

test("the two examples never share an answer with the person", () => {
  for (const answers of every()) {
    const examples = examplesFor(answers);
    assert.equal(examples.length, 2);
    for (const example of examples) {
      for (const key of ["year", "time", "wrong", "plan"] as const) assert.notEqual(example.answers[key], answers[key]);
    }
  }
});

test("each brief names a date, an opener, an audit form and up to two props", () => {
  for (let i = 0; i < 200; i += 1) {
    const brief = briefFor({ name: "Test", year: "Solid", time: "Work", wrong: "Sleep", plan: "Rest" });
    assert.match(brief.date, /^([1-9]|1[0-9]|2[0-8]) [A-Z][a-z]+$/);
    assert.ok(brief.opener && brief.audit);
    assert.equal(brief.props.length, 2);
  }
});

test("the conversation ends with the person's own brief", () => {
  const answers: Answers = { name: "Kavya", year: "Solid", time: "Learning to drive", wrong: "Plans", plan: "Growth" };
  const brief = briefFor(answers);
  const turns = conversation(answers, brief);
  assert.equal(turns.length, 5);
  const last = turns.at(-1);
  assert.equal(last?.role, "user");
  assert.match(last?.content ?? "", /Company: Kavya plc/);
  assert.match(last?.content ?? "", /Props: /);
  assert.match(last?.content ?? "", /Shapes: open the chair's statement on /);
});
