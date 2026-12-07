import type { Kpi } from "../../shared/report.ts";

export function amount(text: string | undefined): number | null {
  if (!text) return null;
  const clean = text.trim();
  const time = /^(\d+)\s*h(?:\s*(\d+)\s*m)?$/i.exec(clean);
  if (time) return Number(time[1]) * 60 + Number(time[2] ?? 0);
  const minutes = /^(\d+)\s*m(?:in)?$/i.exec(clean);
  if (minutes) return Number(minutes[1]);
  const plain = /^-?\d[\d,]*(?:\.\d+)?/.exec(clean.replace(/^[£$€]/, ""));
  return plain ? Number(plain[0].replace(/,/g, "")) : null;
}

export function Figure({ kpi }: { kpi: Kpi }) {
  const now = amount(kpi.value);
  const before = amount(kpi.prior);
  if (now === null || before === null || now < 0 || before < 0) return null;
  const top = Math.max(now, before, 1);
  const width = 120;
  const height = 46;
  const bar = 44;
  const bars = [
    { year: "2025", value: before, x: 0 },
    { year: "2026", value: now, x: width - bar },
  ];
  return (
    <svg class="figure" viewBox={`0 0 ${width} ${height + 14}`} aria-hidden="true">
      <line x1="0" x2={width} y1={height + 0.5} y2={height + 0.5} class="axis" />
      {bars.map(({ year, value, x }) => {
        const h = value === 0 ? 0 : Math.max(2, (value / top) * height);
        return (
          <g key={year}>
            <rect x={x} y={height - h} width={bar} height={h} class={year === "2026" ? "bar now" : "bar"} />
            <text x={x + bar / 2} y={height + 12} text-anchor="middle">
              {year}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
