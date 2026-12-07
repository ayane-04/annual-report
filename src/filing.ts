import { computed, signal } from "@preact/signals";
import { QUESTIONS, type Answers } from "../shared/answers.ts";
import type { Line, Report } from "../shared/report.ts";

export type Stage = "cover" | "questions" | "drafting" | "filed" | "failed";

export const stage = signal<Stage>("cover");
export const name = signal("");
export const picks = signal<Record<string, string>>({});
export const step = signal(0);
export const lines = signal<Line[]>([]);
export const problem = signal<string | null>(null);
export const filedId = signal<string | null>(null);
export const filedAt = signal(new Date().toISOString());

export const draft = computed<Partial<Report>>(() => {
  const report: Partial<Report> & { kpis: Report["kpis"]; risks: string[] } = { kpis: [], risks: [] };
  for (const line of lines.value) {
    if (line.kind === "kpi") report.kpis.push(line.kpi);
    else if (line.kind === "risk") report.risks.push(line.text);
    else report[line.kind] = line.text;
  }
  return report;
});

const TOKENS = "annual-report:tokens";

export function tokens(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TOKENS) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

export function rememberToken(id: string, token: string): void {
  try {
    localStorage.setItem(TOKENS, JSON.stringify({ ...tokens(), [id]: token }));
  } catch {
    return;
  }
}

export function forgetToken(id: string): void {
  const all = tokens();
  delete all[id];
  try {
    localStorage.setItem(TOKENS, JSON.stringify(all));
  } catch {
    return;
  }
}

export function begin(): void {
  picks.value = {};
  step.value = 0;
  stage.value = "questions";
}

export function choose(value: string): void {
  const question = QUESTIONS[step.value];
  picks.value = { ...picks.value, [question.id]: value };
  if (step.value < QUESTIONS.length - 1) step.value += 1;
  else void file();
}

export function back(): void {
  if (step.value > 0) step.value -= 1;
  else stage.value = "cover";
}

function refusal(status: number, error: unknown): string {
  if (error === "visitor") return "That's eight reports from you today. The board will take more tomorrow.";
  if (error === "closed") return "The board has stopped taking reports for today. Come back tomorrow.";
  if (status === 429) return "Too many reports from here in one minute. Give the board a moment.";
  return "The board could not agree on a draft. Try again.";
}

export async function file(): Promise<void> {
  const answers = { name: name.value.trim(), ...picks.value } as Answers;
  stage.value = "drafting";
  lines.value = [];
  problem.value = null;
  try {
    const response = await fetch("/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(answers),
    });
    if (!response.ok || !response.body) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      problem.value = refusal(response.status, data.error);
      stage.value = "failed";
      return;
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const parts = buffer.split("\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) if (part.trim()) handle(JSON.parse(part));
    }
    if (stage.value === "drafting") {
      problem.value = refusal(500, null);
      stage.value = "failed";
    }
  } catch {
    problem.value = refusal(500, null);
    stage.value = "failed";
  }
}

type Event = { t: "line"; line: Line } | { t: "redraft" } | { t: "filed"; id: string; token: string } | { t: "error"; error: string };

function handle(event: Event): void {
  if (event.t === "line") lines.value = [...lines.value, event.line];
  else if (event.t === "redraft") lines.value = [];
  else if (event.t === "filed") {
    rememberToken(event.id, event.token);
    filedAt.value = new Date().toISOString();
    filedId.value = event.id;
    history.replaceState(null, "", `/r/${event.id}`);
    stage.value = "filed";
  } else {
    problem.value = refusal(500, event.error);
    stage.value = "failed";
  }
}
