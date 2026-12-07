import { useEffect, useRef, useState } from "preact/hooks";
import { OTHER_LIMIT, QUESTIONS, cleanText, companyName } from "../../shared/answers.ts";
import { back, choose, name, picks, step } from "../filing.ts";

const SECTIONS = ["Performance", "Operations", "Incidents", "Strategy"];

export function Questions() {
  const index = step.value;
  const question = QUESTIONS[index];
  const heading = useRef<HTMLHeadingElement>(null);
  const [other, setOther] = useState<string | null>(null);
  useEffect(() => {
    setOther(null);
    heading.current?.focus();
  }, [index]);
  const current = picks.value[question.id];
  const submitOther = (event: Event) => {
    event.preventDefault();
    const clean = cleanText(other, OTHER_LIMIT);
    if (/\p{L}/u.test(clean)) choose(clean);
  };
  return (
    <main class="questions">
      <div class="questions-page">
        <header class="running-head">
          <span>{companyName(name.value.trim())}</span>
          <span>Annual Report 2026</span>
        </header>
        <ol class="progress" aria-label={`Question ${index + 2} of 5`}>
          {[0, 1, 2, 3, 4].map((n) => (
            <li class={n <= index + 1 ? "done" : ""} />
          ))}
        </ol>
        <p class="eyebrow">
          Section {index + 2} of 5 · {SECTIONS[index]}
        </p>
        <h2 class="question" ref={heading} tabIndex={-1}>
          {question.title}
        </h2>
        {other === null ? (
          <div class="options" role="group" aria-label={question.title}>
            {question.options.map((option) => (
              <button class={option === current ? "option chosen" : "option"} onClick={() => choose(option)}>
                {option}
              </button>
            ))}
            {question.other && (
              <button class="option quiet" onClick={() => setOther("")}>
                Something else
              </button>
            )}
          </div>
        ) : (
          <form class="other" onSubmit={submitOther}>
            <label class="sr-only" for="other">
              {question.title}
            </label>
            <input
              id="other"
              value={other}
              onInput={(e) => setOther((e.target as HTMLInputElement).value.slice(0, OTHER_LIMIT))}
              placeholder={question.id === "time" ? "Learning to drive" : "My landlord"}
              maxLength={OTHER_LIMIT}
              enterKeyHint="go"
              autoFocus
            />
            <button class="button primary" disabled={!/\p{L}/u.test(other)}>
              Next
            </button>
          </form>
        )}
        <button class="link back" onClick={() => (other === null ? back() : setOther(null))}>
          Back
        </button>
      </div>
    </main>
  );
}
