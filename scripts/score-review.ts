// Turns the filled-in review spreadsheets into the PRD's accuracy numbers.
//
//   npx tsx scripts/score-review.ts [--dir review]
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, pct, scoreReview, tally, type Ratio, type Tally } from "./measure-util";

const dirIdx = process.argv.indexOf("--dir");
const dir = dirIdx >= 0 ? process.argv[dirIdx + 1] : "review";

function load(name: string): Record<string, string>[] {
  const file = join(dir, name);
  if (!existsSync(file)) {
    console.error(`Missing ${file}. Run: npx tsx scripts/export-review.ts`);
    process.exit(1);
  }
  return parseCsv(readFileSync(file, "utf8"));
}

const summary = JSON.parse(readFileSync(join(dir, "summary.json"), "utf8")) as { totalMerges: number; candidateCap: number };
const merges = tally(load("merges.csv"));
const missed = tally(load("missed-duplicates.csv"));
const concepts = tally(load("concepts.csv"));
const scores = scoreReview({ merges, missed, concepts, totalMerges: summary.totalMerges });

const judged = (t: Tally) => `${t.yes + t.no} judged, ${t.unjudged} left blank`;
const range = (r: Ratio) => `${pct(r.lo)} to ${pct(r.hi)}`;

console.log("\n| Metric | Result | Target | Sample |");
console.log("| --- | --- | --- | --- |");
console.log(
  `| Merge precision | ${scores.mergePrecision ? `${pct(scores.mergePrecision.value)} (95% range ${range(scores.mergePrecision)})` : "n/a"} | above 90% | ${judged(merges)} |`
);
console.log(
  `| Extraction accuracy | ${scores.extractionAccuracy ? `${pct(scores.extractionAccuracy.value)} (95% range ${range(scores.extractionAccuracy)})` : "n/a"} | above 85% | ${judged(concepts)} |`
);
console.log(
  `| Duplicate false negatives | ${scores.duplicateFalseNegativeRate === null ? "n/a" : pct(scores.duplicateFalseNegativeRate)} | below 5% | ${missed.yes} missed of ${missed.yes + missed.no} pairs judged |`
);

const warnings: string[] = [];
if (merges.yes + merges.no < 30) warnings.push("fewer than 30 merges judged: the precision figure is rough");
if (concepts.yes + concepts.no < 30) warnings.push("fewer than 30 concepts judged: the accuracy figure is rough");
if (missed.yes + missed.no >= summary.candidateCap) warnings.push("the look-alike list was capped, so false negatives may be understated");
if (merges.unjudged + missed.unjudged + concepts.unjudged > 0) warnings.push("some rows are still blank: only judged rows are counted");
for (const w of warnings) console.log(`\nNote: ${w}.`);
console.log("");