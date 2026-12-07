import type { Config, Context } from "@netlify/functions";
import { parseAnswers, type Answers } from "../../shared/answers.ts";
import { SYSTEM, conversation } from "../../shared/prompt.ts";
import { LineReader, assemble, filler, type Line, type Report } from "../../shared/report.ts";
import { write, type Usage } from "../../server/ai.ts";
import { admit, save } from "../../server/store.ts";

const MODEL = process.env.REPORT_MODEL ?? "claude-haiku-5-5";

async function draft(answers: Answers, onLine: (line: Line) => void): Promise<Report | null> {
  const lines: Line[] = [];
  const reader = new LineReader();
  const usage: Usage = { input: 0, output: 0 };
  const started = Date.now();
  for await (const chunk of write({ model: MODEL, system: SYSTEM, turns: conversation(answers), maxTokens: 900, signal: AbortSignal.timeout(25000) }, usage)) {
    for (const line of reader.feed(chunk)) {
      lines.push(line);
      onLine(line);
    }
  }
  for (const line of reader.flush()) {
    lines.push(line);
    onLine(line);
  }
  const report = assemble(lines);
  console.log(JSON.stringify({ model: MODEL, ...usage, ms: Date.now() - started, complete: !!report, filler: report ? filler(report) : [] }));
  return report;
}

export default async (req: Request, context: Context) => {
  const answers = parseAnswers(await req.json().catch(() => null));
  if (!answers) return Response.json({ error: "bad-answers" }, { status: 400 });
  const gate = await admit(context.ip, (work) => context.waitUntil(work));
  if (gate !== "open") return Response.json({ error: gate }, { status: 429 });

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        let report = await draft(answers, (line) => send({ t: "line", line }));
        if (!report || filler(report).length) {
          send({ t: "redraft" });
          report = (await draft(answers, (line) => send({ t: "line", line }))) ?? report;
        }
        if (!report) {
          send({ t: "error", error: "draft" });
          return;
        }
        const { id, token } = await save({ v: 1, answers, report, filedAt: new Date().toISOString() });
        send({ t: "filed", id, token });
      } catch (error) {
        console.error(error);
        send({ t: "error", error: "draft" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
};

export const config: Config = {
  path: "/api/reports",
  method: "POST",
  rateLimit: { windowLimit: 4, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
