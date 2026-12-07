import { companyName } from "../shared/answers.ts";
import type { Report } from "../shared/report.ts";
import { draft, file, filedAt, filedId, name, problem, stage } from "./filing.ts";
import { Cover } from "./ui/cover.tsx";
import { ReportDocument } from "./ui/document.tsx";
import { FiledReport } from "./ui/filed.tsx";
import { Questions } from "./ui/questions.tsx";

function progress(report: Partial<Report>): string {
  if (report.audit) return "Filing the report.";
  if (report.outlook) return "The auditors are reviewing the accounts.";
  if ((report.risks?.length ?? 0) === 3) return "The board is looking ahead to 2027.";
  if (report.chair) return "The board is assessing the risks.";
  if ((report.kpis?.length ?? 0) === 3) return "The chair is writing a statement.";
  if (report.tagline) return "The board is agreeing the figures.";
  return `The board of ${companyName(name.value.trim())} is in session.`;
}

function Drafting() {
  return (
    <main class="filed drafting">
      <p class="status" role="status">
        {progress(draft.value)}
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
