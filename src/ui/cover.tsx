import { useState } from "preact/hooks";
import { NAME_LIMIT, cleanText } from "../../shared/answers.ts";
import { begin, name } from "../filing.ts";
import { CoverArt } from "./art.tsx";
import { Privacy } from "./privacy.tsx";

export function Cover() {
  const [privacy, setPrivacy] = useState(false);
  const ready = /\p{L}/u.test(name.value);
  const submit = (event: Event) => {
    event.preventDefault();
    name.value = cleanText(name.value, NAME_LIMIT);
    if (ready) begin();
  };
  return (
    <main class="cover">
      <form class="cover-page" onSubmit={submit}>
        <div class="cover-top">
          <p class="eyebrow">Annual Report and Accounts 2026</p>
          <button type="button" class="link quiet" onClick={() => setPrivacy(true)}>
            Privacy
          </button>
        </div>
        <h1 class="company cover-name" style={{ "--chars": Math.max(6, name.value.length + 4) }}>
          <label class="sr-only" for="company-name">
            Your first name
          </label>
          <span class="company-line">
            <input
              id="company-name"
              class="company-input"
              value={name.value}
              onInput={(e) => (name.value = (e.target as HTMLInputElement).value.slice(0, NAME_LIMIT))}
              placeholder="Your name"
              autoComplete="given-name"
              autoCapitalize="words"
              spellcheck={false}
              enterKeyHint="go"
              size={Math.max(4, name.value.length || 9)}
              autoFocus
            />
            <span class="company-suffix">plc</span>
          </span>
        </h1>
        <CoverArt name={name.value} variant="wide" />
        <CoverArt name={name.value} columns={4} rows={5} variant="tall" />
        <p class="pitch">Five questions. The board publishes your 2026 annual report.</p>
        <div class="cover-actions">
          <button class="button primary" disabled={!ready}>
            Begin
          </button>
        </div>
      </form>
      {privacy && <Privacy onClose={() => setPrivacy(false)} />}
    </main>
  );
}
