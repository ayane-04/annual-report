export const QUESTIONS = [
  { id: "year", title: "How was 2026?", options: ["Record year", "Solid", "Mixed", "Rough", "Under review"], other: false },
  { id: "time", title: "Where did the time go?", options: ["Work", "Family", "A side project", "Moving house", "Getting fit", "My phone"], other: true },
  { id: "wrong", title: "What went wrong?", options: ["Sleep", "Money", "The group chat", "Plans", "Housework", "Nothing, apparently"], other: true },
  { id: "plan", title: "And the plan for 2027?", options: ["Growth", "Rest", "A pivot", "Same again"], other: false },
] as const;

export type QuestionId = (typeof QUESTIONS)[number]["id"];

export interface Answers {
  name: string;
  year: string;
  time: string;
  wrong: string;
  plan: string;
}

export const NAME_LIMIT = 24;
export const OTHER_LIMIT = 40;

const INVISIBLE = /[\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g;

export function cleanText(value: unknown, limit: number): string {
  if (typeof value !== "string") return "";
  return value.replace(INVISIBLE, " ").replace(/\s+/g, " ").trim().slice(0, limit).trim();
}

export function companyName(name: string): string {
  return /\b(plc|ltd|limited|inc|llc|group|holdings)\.?$/i.test(name) ? name : `${name} plc`;
}

export function parseAnswers(input: unknown): Answers | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const name = cleanText(raw.name, NAME_LIMIT);
  if (!/\p{L}/u.test(name)) return null;
  const answers: Answers = { name, year: "", time: "", wrong: "", plan: "" };
  for (const question of QUESTIONS) {
    const value = cleanText(raw[question.id], OTHER_LIMIT);
    const listed = (question.options as readonly string[]).includes(value);
    if (!listed && !(question.other && /\p{L}/u.test(value))) return null;
    answers[question.id] = value;
  }
  return answers;
}
