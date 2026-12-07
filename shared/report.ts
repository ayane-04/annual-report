export interface Kpi {
  label: string;
  value: string;
  prior: string;
  note: string;
}

export interface Report {
  tagline: string;
  kpis: Kpi[];
  chair: string;
  risks: string[];
  outlook: string;
  audit: string;
}

export type Line = { kind: "tagline"; text: string } | { kind: "kpi"; kpi: Kpi } | { kind: "chair" | "risk" | "outlook" | "audit"; text: string };

const KINDS = { TAGLINE: "tagline", KPI: "kpi", CHAIR: "chair", RISK: "risk", OUTLOOK: "outlook", AUDIT: "audit" } as const;

const LIMITS = { tagline: 80, label: 64, value: 12, note: 32, chair: 700, risk: 200, outlook: 300, audit: 300 };

function tidy(text: string, limit: number): string {
  return text
    .replace(/\*\*|__|`/g, "")
    .replace(/ for (its|their) patience/gi, "")
    .replace(/\bnever once\b/gi, "never")
    .replace(/\s+/g, " ")
    .replace(/^"([^"]*)"$/, "$1")
    .replace(/^'([^']*)'$/, "$1")
    .trim()
    .slice(0, limit)
    .trim();
}

export function parseLine(raw: string): Line | null {
  const match = /^\s*[-*]?\s*\**(TAGLINE|KPI|CHAIR|RISK|OUTLOOK|AUDIT)\**\s*:\s*(.+)$/.exec(raw);
  if (!match) return null;
  const kind = KINDS[match[1] as keyof typeof KINDS];
  const body = match[2];
  if (kind === "kpi") {
    const parts = body.split("|").map((p) => p.trim());
    if (parts.length !== 4 || parts.some((p) => !p)) return null;
    const [label, value, prior, note] = parts;
    return {
      kind,
      kpi: { label: tidy(label, LIMITS.label), value: tidy(value, LIMITS.value), prior: tidy(prior, LIMITS.value), note: tidy(note, LIMITS.note) },
    };
  }
  const text = tidy(body, LIMITS[kind]);
  return text ? { kind, text } : null;
}

export function assemble(lines: Line[]): Report | null {
  const report: Report = { tagline: "", kpis: [], chair: "", risks: [], outlook: "", audit: "" };
  for (const line of lines) {
    if (line.kind === "kpi") {
      if (report.kpis.length < 3) report.kpis.push(line.kpi);
    } else if (line.kind === "risk") {
      if (report.risks.length < 3) report.risks.push(line.text);
    } else if (!report[line.kind]) {
      report[line.kind] = line.text;
    }
  }
  const complete = report.tagline && report.kpis.length === 3 && report.chair && report.risks.length === 3 && report.outlook && report.audit;
  return complete ? report : null;
}

export class LineReader {
  private buffer = "";
  feed(chunk: string): Line[] {
    this.buffer += chunk;
    const parts = this.buffer.split("\n");
    this.buffer = parts.pop() ?? "";
    return parts.map(parseLine).filter((line): line is Line => line !== null);
  }
  flush(): Line[] {
    const rest = this.buffer;
    this.buffer = "";
    const line = parseLine(rest);
    return line ? [line] : [];
  }
}

const BANNED = [
  /\bjourney/i,
  /\brollercoaster/i,
  /\btestament\b/i,
  /\bnavigat/i,
  /\bembrac/i,
  /\bresilien/i,
  /\bunprecedented\b/i,
  /\bdelv/i,
  /\btapestry\b/i,
  /\bvibrant\b/i,
  /\bthriv/i,
  /\bsynerg/i,
  /\bleverag/i,
  /\bgame-?changer/i,
  /\bself-care\b/i,
  /\bups and downs\b/i,
  /\bhere's to\b/i,
  /\bat the end of the day\b/i,
  /\blevel(led|ed)? up\b/i,
  /\u2014/,
  /!/,
];

export function filler(report: Report): string[] {
  const text = [
    report.tagline,
    ...report.kpis.flatMap((k) => [k.label, k.value, k.prior, k.note]),
    report.chair,
    ...report.risks,
    report.outlook,
    report.audit,
  ].join("\n");
  return BANNED.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source);
}

const PEOPLE =
  /\b(cousin|mother|mum|father|dad|sister|brother|aunt|uncle|nephew|niece|grand(mother|father|parents?|ma|pa)|husband|wife|partner|boyfriend|girlfriend|son|daughter|child|children|kids?|neighbours?|landlord|landlady|colleagues?|boss|flatmate|housemate|roommate|school run)\b/gi;

export function concerns(report: Report, answers: { time: string; wrong: string }): string[] {
  const text = [report.tagline, ...report.kpis.flatMap((k) => [k.label, k.note]), report.chair, ...report.risks, report.outlook, report.audit].join("\n");
  const given = `${answers.time} ${answers.wrong}`.toLowerCase();
  const people = [...new Set([...text.matchAll(PEOPLE)].map((m) => m[0].toLowerCase()))].filter((word) => !given.includes(word.replace(/s$/, "")));
  const found = people.map((word) => `invented ${word}`);
  if (/see note/i.test(text)) found.push("see note");
  if (report.kpis.filter((k) => /^0$/.test(k.prior.trim())).length > 1) found.push("several figures new in 2026");
  return found;
}
