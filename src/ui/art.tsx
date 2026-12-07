const PALETTE = ["var(--navy)", "var(--teal)", "var(--amber)", "var(--coral)", "var(--sky)", "var(--paper)"];
const WEIGHTS = [5, 4, 3, 2, 3, 3];

export function seed(text: string): () => number {
  let h = 2166136261;
  for (const ch of text.toLowerCase()) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(random: () => number): string {
  const total = WEIGHTS.reduce((a, b) => a + b, 0);
  let roll = random() * total;
  for (let i = 0; i < PALETTE.length; i += 1) {
    roll -= WEIGHTS[i];
    if (roll < 0) return PALETTE[i];
  }
  return PALETTE[0];
}

function tile(random: () => number, x: number, y: number, s: number, key: string) {
  const fill = pick(random);
  let ground = pick(random);
  if (ground === fill) ground = fill === "var(--paper)" ? "var(--navy)" : "var(--paper)";
  const kind = Math.floor(random() * 6);
  const corner = Math.floor(random() * 4);
  const cx = corner === 0 || corner === 3 ? x : x + s;
  const cy = corner < 2 ? y : y + s;
  const base = <rect x={x} y={y} width={s} height={s} fill={ground} />;
  let shape;
  if (kind === 0)
    shape = <path d={`M${cx} ${cy} L${cx + (cx === x ? s : -s)} ${cy} A${s} ${s} 0 0 ${corner % 2 ? 0 : 1} ${cx} ${cy + (cy === y ? s : -s)} Z`} fill={fill} />;
  else if (kind === 1) shape = <circle cx={x + s / 2} cy={y + s / 2} r={s / 2} fill={fill} />;
  else if (kind === 2) shape = <path d={corner % 2 ? `M${x} ${y} H${x + s} V${y + s} Z` : `M${x} ${y + s} H${x + s} V${y} Z`} fill={fill} />;
  else if (kind === 3) shape = <rect x={x} y={y + (corner < 2 ? 0 : s / 2)} width={s} height={s / 2} fill={fill} />;
  else if (kind === 4) shape = <circle cx={x + s / 2} cy={y + s / 2} r={s / 4} fill={fill} />;
  else shape = <rect x={x} y={y} width={s} height={s} fill={fill} />;
  return (
    <g key={key}>
      {base}
      {shape}
    </g>
  );
}

export function CoverArt({ name, columns = 6, rows = 4, variant = "" }: { name: string; columns?: number; rows?: number; variant?: string }) {
  const random = seed(name.trim() || "plc");
  const size = 100;
  const tiles = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) tiles.push(tile(random, col * size, row * size, size, `${row}-${col}`));
  }
  return (
    <svg
      class={`art ${variant}`.trim()}
      viewBox={`0 0 ${columns * size} ${rows * size}`}
      role="img"
      aria-label="Cover artwork"
      preserveAspectRatio="xMidYMid slice"
    >
      {tiles}
    </svg>
  );
}
