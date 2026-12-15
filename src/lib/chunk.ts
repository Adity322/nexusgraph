export function chunkText(text: string, max = 1500): string[] {
  const paras = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  const flush = () => { if (cur) { chunks.push(cur); cur = ""; } };

  for (const p of paras) {
    const pieces = p.length > max ? p.match(new RegExp(`.{1,${max}}(\\s|$)`, "gs")) ?? [p] : [p];
    for (const piece of pieces) {
      if (cur && cur.length + piece.length + 2 > max) flush();
      cur += (cur ? "\n\n" : "") + piece.trim();
    }
  }
  flush();
  return chunks;
}
export type SplitOptions = {
  minChars: number;
  maxChars: number;
  percentile: number;
};

export const SPLIT_DEFAULTS: SplitOptions = { minChars: 700, maxChars: 2500, percentile: 0.2 };
const UNIT_CHARS = 250;

export function splitSentences(text: string, maxLen = SPLIT_DEFAULTS.maxChars): string[] {
  const raw = text.replace(/\r\n/g, "\n").split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])|\n+/);
  const out: string[] = [];
  for (const r of raw) {
    const s = r.trim();
    if (!s) continue;
    if (s.length <= maxLen) out.push(s);
    else for (const piece of s.match(new RegExp(`.{1,${maxLen}}(\\s|$)`, "gs")) ?? [s]) out.push(piece.trim());
  }
  return out;
}
export function groupUnits(sentences: string[], unitChars = UNIT_CHARS): string[] {
  const units: string[] = [];
  let cur = "";
  for (const s of sentences) {
    cur = cur ? `${cur} ${s}` : s;
    if (cur.length >= unitChars) {
      units.push(cur);
      cur = "";
    }
  }
  if (cur) {
    if (units.length && cur.length < unitChars / 2) units[units.length - 1] += ` ${cur}`;
    else units.push(cur);
  }
  return units;
}

const dot = (a: number[], b: number[]) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
export function planChunks(units: string[], vectors: number[][], opts: Partial<SplitOptions> = {}): string[] {
  const { minChars, maxChars, percentile } = { ...SPLIT_DEFAULTS, ...opts };
  const n = units.length;
  if (n === 0) return [];

  const lens = units.map((u) => u.length + 2);
  const sim: number[] = []; 
  for (let i = 0; i < n - 1; i++) sim.push(dot(vectors[i], vectors[i + 1]));
  const sorted = [...sim].sort((a, b) => a - b);
  const cut = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * percentile))] : -Infinity;

  const chunks: string[] = [];
  let start = 0;
  while (start < n) {
    let end = start;
    let size = lens[start];
    while (end < n - 1) {
      const next = lens[end + 1];
      if (size >= minChars && sim[end] <= cut) break; 
      if (size + next > maxChars) {
        let best = -1;
        let bestSim = Infinity;
        let acc = 0;
        for (let j = start; j <= end; j++) {
          acc += lens[j];
          if (acc >= minChars && sim[j] < bestSim) {
            bestSim = sim[j];
            best = j;
          }
        }
        if (best >= 0) end = best;
        break;
      }
      end++;
      size += next;
    }
    chunks.push(units.slice(start, end + 1).join("\n\n"));
    start = end + 1;
  }
  return chunks;
}

export async function chunkSemantic(
  text: string,
  embedMany: (texts: string[]) => Promise<number[][]>,
  opts: Partial<SplitOptions> = {}
): Promise<string[]> {
  const maxChars = opts.maxChars ?? SPLIT_DEFAULTS.maxChars;
  const clean = text.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean]; // short input: one chunk, no embedding calls

  // units never span a blank line: paragraph breaks are a strong hint of a topic change
  const units = clean
    .split(/\n{2,}/)
    .flatMap((para) => groupUnits(splitSentences(para, maxChars)));
  if (units.length < 4) return chunkText(clean, maxChars);
  const vectors = await embedMany(units);
  if (vectors.length !== units.length) throw new Error("embedding count mismatch");
  return planChunks(units, vectors, opts);
}