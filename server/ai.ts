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

type Provider = "anthropic" | "openai" | "gemini" | "openrouter";

function providerOf(model: string): Provider {
  if (model.startsWith("claude-")) return "anthropic";
  if (model.startsWith("gemini-")) return "gemini";
  if (model.includes("/")) return "openrouter";
  return "openai";
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function* sse(response: Response): AsyncGenerator<string> {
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
    for (const line of lines) {
      if (line.startsWith("data:")) yield line.slice(5).trim();
    }
  }
  if (buffer.startsWith("data:")) yield buffer.slice(5).trim();
}

export async function* write(draft: Draft, usage: Usage): AsyncGenerator<string> {
  const provider = providerOf(draft.model);
  if (provider === "anthropic") {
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
    for await (const data of sse(response)) {
      const event = JSON.parse(data);
      if (event.type === "content_block_delta" && event.delta?.type === "text_delta") yield event.delta.text;
      else if (event.type === "message_start") usage.input = event.message?.usage?.input_tokens ?? 0;
      else if (event.type === "message_delta") usage.output = event.usage?.output_tokens ?? usage.output;
      else if (event.type === "error") throw new Error(`model error: ${JSON.stringify(event.error).slice(0, 300)}`);
    }
    return;
  }
  if (provider === "gemini") {
    const response = await fetch(`${env("GOOGLE_GEMINI_BASE_URL")}/v1beta/models/${draft.model}:streamGenerateContent?alt=sse`, {
      method: "POST",
      signal: draft.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: draft.system }] },
        contents: draft.turns.map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.content }] })),
        generationConfig: { temperature: 1, maxOutputTokens: draft.maxTokens },
      }),
    });
    for await (const data of sse(response)) {
      const event = JSON.parse(data);
      for (const part of event.candidates?.[0]?.content?.parts ?? []) if (typeof part.text === "string" && !part.thought) yield part.text;
      if (event.usageMetadata) {
        usage.input = event.usageMetadata.promptTokenCount ?? usage.input;
        usage.output = (event.usageMetadata.candidatesTokenCount ?? 0) + (event.usageMetadata.thoughtsTokenCount ?? 0);
      }
    }
    return;
  }
  const openrouter = provider === "openrouter";
  const url = openrouter ? `${env("OPENROUTER_BASE_URL")}/chat/completions` : `${env("OPENAI_BASE_URL")}/v1/chat/completions`;
  const key = openrouter ? env("OPENROUTER_API_KEY") : env("OPENAI_API_KEY");
  const reasoning = !openrouter && /^gpt-5/.test(draft.model);
  const response = await fetch(url, {
    method: "POST",
    signal: draft.signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: draft.model,
      messages: [{ role: reasoning ? "developer" : "system", content: draft.system }, ...draft.turns],
      stream: true,
      stream_options: { include_usage: true },
      ...(reasoning ? { reasoning_effort: "minimal", max_completion_tokens: draft.maxTokens } : { temperature: 1, max_tokens: draft.maxTokens }),
    }),
  });
  for await (const data of sse(response)) {
    if (data === "[DONE]") break;
    const event = JSON.parse(data);
    const text = event.choices?.[0]?.delta?.content;
    if (typeof text === "string") yield text;
    if (event.usage) {
      usage.input = event.usage.prompt_tokens ?? usage.input;
      usage.output = event.usage.completion_tokens ?? usage.output;
    }
  }
}
