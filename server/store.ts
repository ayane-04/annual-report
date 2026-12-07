import { getStore } from "@netlify/blobs";
import type { Answers } from "../shared/answers.ts";
import type { Report } from "../shared/report.ts";

export interface Filed {
  v: 1;
  answers: Answers;
  report: Report;
  filedAt: string;
}

export const LIMITS = { perDay: 120, perCycle: 900, perVisitorPerDay: 10 };

const reports = () => getStore({ name: "reports", consistency: "strong" });
const counters = () => getStore({ name: "counters", consistency: "strong" });

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomId(length: number): string {
  const limit = 256 - (256 % ALPHABET.length);
  let id = "";
  while (id.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && id.length < length) id += ALPHABET[byte % ALPHABET.length];
    }
  }
  return id;
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(digest).toString("base64url");
}

export async function save(filed: Filed): Promise<{ id: string; token: string }> {
  const token = randomId(24);
  const deleteHash = await sha256(token);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const id = randomId(12);
    const result = await reports().setJSON(id, filed, { metadata: { deleteHash }, onlyIfNew: true });
    if (result.modified) return { id, token };
  }
  throw new Error("could not find a free id");
}

export async function load(id: string): Promise<Filed | null> {
  if (!/^[a-zA-Z0-9]{12}$/.test(id)) return null;
  return ((await reports().get(id, { type: "json" })) as Filed | null) ?? null;
}

export async function remove(id: string, token: string): Promise<"deleted" | "missing" | "denied"> {
  if (!/^[a-zA-Z0-9]{12}$/.test(id)) return "missing";
  const entry = await reports().getMetadata(id);
  if (!entry) return "missing";
  if (entry.metadata.deleteHash !== (await sha256(token))) return "denied";
  await reports().delete(id);
  return "deleted";
}

async function increment(key: string, limit: number): Promise<number> {
  const store = counters();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const current = await store.getWithMetadata(key, { type: "json" });
    const count = (current?.data as { n: number } | null)?.n ?? 0;
    if (count >= limit) return 0;
    const result = current
      ? await store.setJSON(key, { n: count + 1 }, { onlyIfMatch: current.etag })
      : await store.setJSON(key, { n: count + 1 }, { onlyIfNew: true });
    if (result.modified) return count + 1;
  }
  return 0;
}

let cachedSalt: string | null = null;

async function salt(): Promise<string> {
  if (cachedSalt) return cachedSalt;
  const store = counters();
  const existing = await store.get("salt", { type: "text" });
  if (existing) return (cachedSalt = existing);
  await store.set("salt", randomId(32), { onlyIfNew: true });
  cachedSalt = (await store.get("salt", { type: "text" })) as string;
  return cachedSalt;
}

async function sweep(day: string): Promise<void> {
  const store = counters();
  const { blobs } = await store.list({ prefix: "visitor/" });
  await Promise.all(blobs.filter((blob) => !blob.key.startsWith(`visitor/${day}/`)).map((blob) => store.delete(blob.key)));
}

export type Gate = "open" | "visitor" | "closed";

// The team's credit allowance renews on the 6th of each month, so the long cap follows that cycle rather than the calendar month.
function cycle(now: Date): string {
  return new Date(now.getTime() - 5 * 86_400_000).toISOString().slice(0, 7);
}

export async function admit(visitor: string, later: (work: Promise<unknown>) => void, now = new Date()): Promise<Gate> {
  const day = now.toISOString().slice(0, 10);
  const who = await sha256(`${await salt()}:${day}:${visitor}`);
  if (!(await increment(`visitor/${day}/${who}`, LIMITS.perVisitorPerDay))) return "visitor";
  const [today, period] = await Promise.all([increment(`day/${day}`, LIMITS.perDay), increment(`cycle/${cycle(now)}`, LIMITS.perCycle)]);
  if (today === 1) later(sweep(day).catch(() => undefined));
  return today && period ? "open" : "closed";
}
