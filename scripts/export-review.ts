// Builds three spreadsheets for a manual review (PRD success metrics):
//   review/merges.csv             were automatic merges correct?        (merge precision)
//   review/missed-duplicates.csv  pairs that look alike but were NOT merged  (duplicate false negatives)
//   review/concepts.csv           are extracted concepts sensible?      (extraction accuracy)
// Fill the empty "verdict" column with y or n, then run: npx tsx scripts/score-review.ts
//
//   npx tsx scripts/export-review.ts
import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { prisma } from "../src/lib/db";
import { toCsv } from "./measure-util";

const THRESHOLD = Number(process.env.MERGE_THRESHOLD ?? 0.95);
const SAMPLE_MERGES = 100;
const SAMPLE_CONCEPTS = 100;
const SAMPLE_PAIRS = 100;
const PAIR_FLOOR = 0.8; // pairs below this similarity are not worth a look

async function main() {
  mkdirSync("review", { recursive: true });

  // 1) merges: random sample. Merges that were undone in the History panel start as "n".
  const merges = await prisma.$queryRaw<
    { id: string; canvas: string | null; new_label: string; merged_into: string; sim: number; undone: boolean }[]
  >`
    SELECT e.id, s.title AS canvas, e.payload->>'label' AS new_label, e.payload->>'mergedInto' AS merged_into,
           (e.payload->>'sim')::float AS sim, (e."undoneAt" IS NOT NULL) AS undone
    FROM "GraphEvent" e LEFT JOIN "Source" s ON s.id = e."sourceId"
    WHERE e.type = 'NODE_MERGED'
    ORDER BY random() LIMIT ${SAMPLE_MERGES}`;
  const [{ total_merges }] = await prisma.$queryRaw<{ total_merges: number }[]>`
    SELECT count(*)::int AS total_merges FROM "GraphEvent" WHERE type = 'NODE_MERGED'`;

  writeFileSync(
    "review/merges.csv",
    toCsv(
      merges.map((m) => ({ ...m, verdict: m.undone ? "n" : "" })),
      ["id", "canvas", "new_label", "merged_into", "sim", "undone", "verdict"]
    )
  );

  // 2) most similar pairs inside one canvas that were left separate
  const pairs = await prisma.$queryRaw<
    { canvas: string | null; a_label: string; b_label: string; sim: number }[]
  >`
    SELECT s.title AS canvas, a.label AS a_label, b.label AS b_label, 1 - (a.embedding <=> b.embedding) AS sim
    FROM "Node" a
    JOIN "Node" b ON b."sourceId" = a."sourceId" AND a.id < b.id
    JOIN "Source" s ON s.id = a."sourceId"
    WHERE a."deletedAt" IS NULL AND b."deletedAt" IS NULL
      AND a.embedding IS NOT NULL AND b.embedding IS NOT NULL
      AND 1 - (a.embedding <=> b.embedding) BETWEEN ${PAIR_FLOOR} AND ${THRESHOLD}
    ORDER BY sim DESC LIMIT ${SAMPLE_PAIRS}`;
  writeFileSync(
    "review/missed-duplicates.csv",
    toCsv(pairs.map((p) => ({ ...p, verdict: "" })), ["canvas", "a_label", "b_label", "sim", "verdict"])
  );

  // 3) concepts: random sample with the parent for context
  const concepts = await prisma.$queryRaw<{ canvas: string | null; label: string; parent_label: string | null }[]>`
    SELECT s.title AS canvas, n.label, p.label AS parent_label
    FROM "Node" n
    JOIN "Source" s ON s.id = n."sourceId"
    LEFT JOIN "Node" p ON p.id = n."parentId"
    WHERE n."deletedAt" IS NULL AND s.type <> 'synthetic'
    ORDER BY random() LIMIT ${SAMPLE_CONCEPTS}`;
  writeFileSync(
    "review/concepts.csv",
    toCsv(concepts.map((c) => ({ ...c, verdict: "" })), ["canvas", "label", "parent_label", "verdict"])
  );

  writeFileSync(
    "review/summary.json",
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        mergeThreshold: THRESHOLD,
        totalMerges: total_merges,
        sampledMerges: merges.length,
        candidatePairs: pairs.length,
        candidateCap: SAMPLE_PAIRS,
        sampledConcepts: concepts.length,
      },
      null,
      2
    )
  );

  console.log(`Wrote review/ with ${merges.length} merges (of ${total_merges}), ${pairs.length} look-alike pairs, ${concepts.length} concepts.`);
  console.log("Open each CSV, fill the verdict column with y or n, save, then run: npx tsx scripts/score-review.ts");
  if (pairs.length >= SAMPLE_PAIRS) console.log("Note: the look-alike list hit its cap, so the false-negative rate may be understated.");
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});