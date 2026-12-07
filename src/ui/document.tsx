import { companyName } from "../../shared/answers.ts";
import type { Report } from "../../shared/report.ts";
import { CoverArt, seed } from "./art.tsx";
import { Figure } from "./figure.tsx";

const TRENDS = [
  { label: "Rising", glyph: "M4 14 L12 6 L20 14" },
  { label: "Stable", glyph: "M4 10 H20 M14 4 L20 10 L14 16" },
  { label: "Falling", glyph: "M4 6 L12 14 L20 6" },
];

function Pending({ lines = 1 }: { lines?: number }) {
  return (
    <span class="pending" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <span style={{ width: `${i === lines - 1 && lines > 1 ? 60 : 100}%` }} />
      ))}
    </span>
  );
}

function filedOn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function ReportDocument({ name, report, id, filedAt }: { name: string; report: Partial<Report>; id?: string; filedAt?: string }) {
  const company = companyName(name);
  const kpis = report.kpis ?? [];
  const risks = report.risks ?? [];
  const random = seed(`${name}:risks`);
  return (
    <article class="document">
      <header class="doc-cover">
        <CoverArt name={name} columns={6} rows={3} />
        <div class="doc-title">
          <p class="eyebrow">Annual Report and Accounts 2026</p>
          <h1 class="company">{company}</h1>
          <p class="tagline">{report.tagline ?? <Pending />}</p>
        </div>
      </header>

      <section class="doc-section highlights" aria-labelledby="h-highlights">
        <h2 id="h-highlights">Highlights</h2>
        <div class="kpis">
          {[0, 1, 2].map((i) => {
            const kpi = kpis[i];
            return kpi ? (
              <div class="kpi" key={i}>
                <p class="kpi-value">{kpi.value}</p>
                <p class="kpi-label">{kpi.label}</p>
                <p class="kpi-change">
                  2025: {kpi.prior} · {kpi.note}
                </p>
                <Figure kpi={kpi} />
              </div>
            ) : (
              <div class="kpi" key={i}>
                <Pending lines={3} />
              </div>
            );
          })}
        </div>
      </section>

      <section class="doc-section chair" aria-labelledby="h-chair">
        <h2 id="h-chair">Chair's statement</h2>
        {report.chair ? <p class="lead">{report.chair}</p> : <Pending lines={4} />}
        <p class="signature" aria-label={`Signed, ${name}, Chair`}>
          <span class="signed">{name}</span>
          <span class="role">{name}, Chair</span>
        </p>
      </section>

      <section class="doc-section risks" aria-labelledby="h-risks">
        <h2 id="h-risks">Principal risks</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Risk</th>
              <th scope="col">Trend</th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map((i) => {
              const trend = TRENDS[Math.floor(random() * TRENDS.length)];
              return (
                <tr key={i}>
                  <td>{risks[i] ?? <Pending lines={1} />}</td>
                  <td class="trend">
                    {risks[i] && (
                      <svg viewBox="0 0 24 20" role="img" aria-label={trend.label}>
                        <path d={trend.glyph} />
                      </svg>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section class="doc-section outlook" aria-labelledby="h-outlook">
        <h2 id="h-outlook">Outlook for 2027</h2>
        {report.outlook ? <p>{report.outlook}</p> : <Pending lines={2} />}
      </section>

      <section class="doc-section audit" aria-labelledby="h-audit">
        <h2 id="h-audit">Independent auditor's opinion</h2>
        {report.audit ? <p>{report.audit}</p> : <Pending lines={2} />}
      </section>

      <footer class="doc-foot">
        {id && filedAt ? (
          <>
            <span>Filed {filedOn(filedAt)}</span>
            <span>Report no. {id.replace(/(.{4})(?=.)/g, "$1-")}</span>
          </>
        ) : (
          <span>Draft for the board</span>
        )}
      </footer>
    </article>
  );
}
