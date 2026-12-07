import { useEffect, useState } from "preact/hooks";
import type { Report } from "../../shared/report.ts";
import { forgetToken, rememberToken, tokens } from "../filing.ts";
import { ReportDocument } from "./document.tsx";
import { Sheet } from "./sheet.tsx";

export interface Filed {
  name: string;
  report: Report;
  filedAt: string;
}

type State = { kind: "loading" } | { kind: "missing" } | { kind: "failed" } | { kind: "ready"; filed: Filed } | { kind: "withdrawn" };

export function FiledReport({ id, initial }: { id: string; initial?: Filed }) {
  const [state, setState] = useState<State>(initial ? { kind: "ready", filed: initial } : { kind: "loading" });
  const [token, setToken] = useState<string | null>(() => tokens()[id] ?? null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState<"link" | "delete" | null>(null);

  useEffect(() => {
    const match = /^#delete=([A-Za-z0-9]+)$/.exec(location.hash);
    if (match) {
      rememberToken(id, match[1]);
      setToken(match[1]);
      history.replaceState(null, "", location.pathname);
    }
    if (initial) return;
    const controller = new AbortController();
    fetch(`/api/reports/${id}`, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 404) setState({ kind: "missing" });
        else if (!response.ok) setState({ kind: "failed" });
        else setState({ kind: "ready", filed: (await response.json()) as Filed });
      })
      .catch(() => controller.signal.aborted || setState({ kind: "failed" }));
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (state.kind === "ready") document.title = `${state.filed.name}'s annual report 2026`;
  }, [state]);

  const copy = async (text: string, what: "link" | "delete") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  };

  const withdraw = async () => {
    if (!token) return;
    const response = await fetch(`/api/reports/${id}`, { method: "DELETE", headers: { "x-delete-token": token } });
    if (response.ok || response.status === 404) {
      forgetToken(id);
      setConfirming(false);
      setState({ kind: "withdrawn" });
    }
  };

  if (state.kind === "loading") return <main class="notice-page" aria-busy="true" />;
  if (state.kind !== "ready") {
    const message =
      state.kind === "withdrawn"
        ? "This report has been withdrawn by the board."
        : state.kind === "missing"
          ? "There is no report at this address. It may have been withdrawn."
          : "The report could not be fetched. Try again in a moment.";
    return (
      <main class="notice-page">
        <p class="eyebrow">Annual Report 2026</p>
        <h1>{message}</h1>
        <a class="button primary" href="/">
          Write your own
        </a>
      </main>
    );
  }

  const link = `${location.origin}/r/${id}`;
  const shareable = "share" in navigator && matchMedia("(pointer: coarse)").matches;
  const share = () =>
    shareable ? navigator.share({ title: `${state.filed.name}'s annual report 2026`, url: link }).catch(() => undefined) : copy(link, "link");
  return (
    <main class="filed">
      <nav class="actions" aria-label="Report actions">
        <button class="button primary" onClick={share}>
          {shareable ? "Share" : copied === "link" ? "Link copied" : "Copy link"}
        </button>
        <button class="button" onClick={() => window.print()}>
          Save as PDF
        </button>
        {token && (
          <button class="button" onClick={() => setConfirming(true)}>
            Delete
          </button>
        )}
        <a class="link" href="/">
          Write another
        </a>
      </nav>
      <ReportDocument name={state.filed.name} report={state.filed.report} id={id} filedAt={state.filed.filedAt} />
      {confirming && token && (
        <Sheet title="Delete this report?" onClose={() => setConfirming(false)}>
          <p>The link will stop working for everyone. This can't be undone.</p>
          <div class="sheet-actions">
            <button class="button danger" onClick={withdraw}>
              Delete it
            </button>
            <button class="button" onClick={() => copy(`${link}#delete=${token}`, "delete")}>
              {copied === "delete" ? "Copied" : "Copy a delete link for later"}
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
