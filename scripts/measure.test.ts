import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, percentile, ratio, scoreReview, tally, toCsv, wilson } from "./measure-util";

test("percentile uses nearest rank", () => {
  const v = Array.from({ length: 20 }, (_, i) => i + 1); // 1..20
  assert.equal(percentile(v, 50), 10);
  assert.equal(percentile(v, 95), 19);
  assert.equal(percentile(v, 100), 20);
  assert.equal(percentile([7], 95), 7);
  assert.ok(Number.isNaN(percentile([], 95)));
});

test("csv survives commas, quotes and newlines in fields", () => {
  const rows = [
    { label: 'Said "hello", then left', parent: "Line one\nLine two", verdict: "" },
    { label: "Plain", parent: "", verdict: "y" },
  ];
  const back = parseCsv(toCsv(rows, ["label", "parent", "verdict"]));
  assert.equal(back.length, 2);
  assert.equal(back[0].label, 'Said "hello", then left');
  assert.equal(back[0].parent, "Line one\nLine two");
  assert.equal(back[1].verdict, "y");
});

test("parseCsv copes with Windows line endings and blank lines", () => {
  const out = parseCsv("a,b\r\n1,2\r\n\r\n3,4\r\n");
  assert.deepEqual(out, [{ a: "1", b: "2" }, { a: "3", b: "4" }]);
});

test("tally counts y/n in any case and ignores blanks", () => {
  const t = tally([{ verdict: "Y" }, { verdict: "yes" }, { verdict: "n" }, { verdict: "" }, { verdict: "?" }]);
  assert.deepEqual(t, { yes: 2, no: 1, unjudged: 2 });
});

test("wilson interval brackets the estimate and narrows with more data", () => {
  const [lo1, hi1] = wilson(9, 10);
  const [lo2, hi2] = wilson(90, 100);
  assert.ok(lo1 < 0.9 && hi1 > 0.9);
  assert.ok(hi2 - lo2 < hi1 - lo1);
  assert.deepEqual(wilson(0, 0), [0, 0]);
});

test("scoring: precision, accuracy and the false-negative estimate", () => {
  const s = scoreReview({
    merges: { yes: 45, no: 5, unjudged: 0 }, // 90% precision
    missed: { yes: 4, no: 36, unjudged: 0 },
    concepts: { yes: 88, no: 12, unjudged: 0 },
    totalMerges: 200,
  });
  assert.equal(s.mergePrecision?.value, 0.9);
  assert.equal(s.extractionAccuracy?.value, 0.88);
  // correct merges ~ 200 * 0.9 = 180; FN = 4 / (4 + 180)
  assert.ok(Math.abs((s.duplicateFalseNegativeRate ?? 0) - 4 / 184) < 1e-9);
});

test("scoring returns null when nothing has been judged", () => {
  const empty = { yes: 0, no: 0, unjudged: 10 };
  const s = scoreReview({ merges: empty, missed: empty, concepts: empty, totalMerges: 10 });
  assert.equal(s.mergePrecision, null);
  assert.equal(s.extractionAccuracy, null);
  assert.equal(s.duplicateFalseNegativeRate, null);
  assert.equal(ratio(empty), null);
});