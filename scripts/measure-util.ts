// Small pure helpers shared by the measurement scripts (and unit-tested in measure.test.ts).

/** Nearest-rank percentile (p in 0..100). */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[Math.min(sorted.length, rank) - 1];
}

/** 95% Wilson score interval for a proportion: honest about small samples. */
export function wilson(yes: number, n: number, z = 1.96): [number, number] {
  if (n === 0) return [0, 0];
  const p = yes / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n)) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

const needsQuotes = /[",\r\n]/;
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return needsQuotes.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Rows to CSV text. A BOM is added so Excel reads UTF-8 correctly. */
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const lines = [columns.join(",")];
  for (const r of rows) lines.push(columns.map((c) => cell(r[c])).join(","));
  return "\uFEFF" + lines.join("\n") + "\n";
}

/** CSV text to rows keyed by the header line. Handles quotes, commas and newlines inside fields. */
export function parseCsv(text: string): Record<string, string>[] {
  const s = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((f) => f.trim() !== ""));
  if (nonEmpty.length === 0) return [];
  const [header, ...body] = nonEmpty;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

export type Tally = { yes: number; no: number; unjudged: number };

/** Counts y / n answers in a column. Anything else (blank, "?") counts as not yet judged. */
export function tally(rows: Record<string, string>[], key = "verdict"): Tally {
  const t: Tally = { yes: 0, no: 0, unjudged: 0 };
  for (const r of rows) {
    const v = (r[key] ?? "").trim().toLowerCase();
    if (["y", "yes", "1", "true"].includes(v)) t.yes++;
    else if (["n", "no", "0", "false"].includes(v)) t.no++;
    else t.unjudged++;
  }
  return t;
}

export type Ratio = { value: number; lo: number; hi: number; n: number };

export function ratio(t: Tally): Ratio | null {
  const n = t.yes + t.no;
  if (n === 0) return null;
  const [lo, hi] = wilson(t.yes, n);
  return { value: t.yes / n, lo, hi, n };
}

export type ReviewScores = {
  mergePrecision: Ratio | null;
  extractionAccuracy: Ratio | null;
  /** missed duplicates / (missed duplicates + estimated correct merges) */
  duplicateFalseNegativeRate: number | null;
};

export function scoreReview(input: { merges: Tally; missed: Tally; concepts: Tally; totalMerges: number }): ReviewScores {
  const mergePrecision = ratio(input.merges);
  const extractionAccuracy = ratio(input.concepts);
  let duplicateFalseNegativeRate: number | null = null;
  if (mergePrecision && input.missed.yes + input.missed.no > 0) {
    const correctMerges = input.totalMerges * mergePrecision.value;
    const denom = input.missed.yes + correctMerges;
    duplicateFalseNegativeRate = denom === 0 ? 0 : input.missed.yes / denom;
  }
  return { mergePrecision, extractionAccuracy, duplicateFalseNegativeRate };
}

export const pct = (x: number) => `${(x * 100).toFixed(1)}%`;