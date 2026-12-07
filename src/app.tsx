import { companyName } from "../shared/answers.ts";
import type { Report } from "../shared/report.ts";
import { draft, file, filedAt, filedId, name, problem, stage } from "./filing.ts";
import { Cover } from "./ui/cover.tsx";
import { ReportDocument } from "./ui/document.tsx";
import { FiledReport } from "./ui/filed.tsx";
import { Questions } from "./ui/questions.tsx";

function Drafting() {
  return (
    <main class="filed drafting">
      <p class="status" role="status">
        The board is drafting the report for {companyName(name.value.trim())}.
      </p>
      <ReportDocument name={name.value.trim()} report={draft.value} />
    </main>
  );
}

function Failed() {
  return (
    <main class="notice-page">
      <p class="eyebrow">Annual Report 2026</p>
      <h1>{problem.value}</h1>
      <div class="notice-actions">
        <button class="button primary" onClick={() => void file()}>
          Try again
        </button>
        <a class="link" href="/">
          Start over
        </a>
      </div>
    </main>
  );
}

export function App() {
  const linked = /^\/r\/([A-Za-z0-9]{12})\/?$/.exec(location.pathname);
  if (stage.value === "filed" && filedId.value) {
    return <FiledReport id={filedId.value} initial={{ name: name.value.trim(), report: draft.value as Report, filedAt: filedAt.value }} />;
  }
  if (linked) return <FiledReport id={linked[1]} />;
  if (stage.value === "questions") return <Questions />;
  if (stage.value === "drafting") return <Drafting />;
  if (stage.value === "failed") return <Failed />;
  return <Cover />;
}
