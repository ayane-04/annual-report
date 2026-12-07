import type { Config, Context } from "@netlify/functions";
import { parseAnswers, type Answers } from "../../shared/answers.ts";
import { SYSTEM, briefFor, conversation, type Brief } from "../../shared/prompt.ts";
import { LineReader, assemble, concerns, filler, type Line, type Report } from "../../shared/report.ts";
import { write, type Usage } from "../../server/ai.ts";
import { admit, save } from "../../server/store.ts";

const MODEL = "claude-haiku-5-5";

async function draft(answers: Answers, brief: Brief, onLine: (line: Line) => void, stop: AbortSignal): Promise<Report | null> {
  const lines: Line[] = [];
  const reader = new LineReader();
  const usage: Usage = { input: 0, output: 0 };
  const started = Date.now();
  const signal = AbortSignal.any([stop, AbortSignal.timeout(25000)]);
  for await (const chunk of write({ model: MODEL, system: SYSTEM, turns: conversation(answers, brief), maxTokens: 900, signal }, usage)) {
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
  console.log(
    JSON.stringify({
      model: MODEL,
      ...usage,
      ms: Date.now() - started,
      complete: !!report,
      filler: report ? [...filler(report), ...concerns(report, answers)] : [],
    }),
  );
  return report;
}

export default async (req: Request, context: Context) => {
  const answers = parseAnswers(await req.json().catch(() => null));
  if (!answers) return Response.json({ error: "bad-answers" }, { status: 400 });
  const gate = admit(context.ip, (work) => context.waitUntil(work));
  const stop = new AbortController();
  const brief = briefFor(answers);

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(
          encoder.encode(`${JSON.stringify(event)}
`),
        );
      let open = false;
      const held: Line[] = [];
      const onLine = (line: Line) => (open ? send({ t: "line", line }) : held.push(line));
      const admitted = gate.then((result) => {
        if (result === "open") {
          open = true;
          for (const line of held.splice(0)) send({ t: "line", line });
        } else stop.abort();
        return result;
      });
      admitted.catch(() => undefined);
      try {
        let report = await draft(answers, brief, onLine, stop.signal).catch((error) => {
          if (stop.signal.aborted) return null;
          throw error;
        });
        const result = await admitted;
        if (result !== "open") {
          send({ t: "error", error: result });
          return;
        }
        if (!report || filler(report).length || concerns(report, answers).length) {
          send({ t: "redraft" });
          report = (await draft(answers, brief, onLine, stop.signal)) ?? report;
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
