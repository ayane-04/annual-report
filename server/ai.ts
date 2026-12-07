import type { Turn } from "../shared/prompt.ts";

export interface Usage {
  input: number;
  output: number;
}

export interface Draft {
  model: string;
  system: string;
  turns: Turn[];
  maxTokens: number;
  signal?: AbortSignal;
}

interface StreamEvent {
  type: string;
  delta?: { type?: string; text?: string };
  message?: { usage?: { input_tokens?: number } };
  usage?: { output_tokens?: number };
  error?: unknown;
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function* events(response: Response): AsyncGenerator<StreamEvent> {
  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(`model request failed: ${response.status} ${detail.slice(0, 300)}`);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line.startsWith("data:")) yield JSON.parse(line.slice(5)) as StreamEvent;
  }
}

// The request shape follows the gateway's REST example: https://docs.netlify.com/build/ai-gateway/overview/#using-official-rest-apis
export async function* write(draft: Draft, usage: Usage): AsyncGenerator<string> {
  const response = await fetch(`${env("ANTHROPIC_BASE_URL")}/v1/messages`, {
    method: "POST",
    signal: draft.signal,
    headers: { "content-type": "application/json", "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: draft.model,
      max_tokens: draft.maxTokens,
      thinking: { type: "disabled" },
      system: draft.system,
      messages: draft.turns,
      stream: true,
    }),
  });
  for await (const event of events(response)) {
    if (event.type === "content_block_delta" && event.delta?.type === "text_delta" && event.delta.text) yield event.delta.text;
    else if (event.type === "message_start") usage.input = event.message?.usage?.input_tokens ?? 0;
    else if (event.type === "message_delta") usage.output = event.usage?.output_tokens ?? usage.output;
    else if (event.type === "error") throw new Error(`model error: ${JSON.stringify(event.error).slice(0, 300)}`);
  }
}
