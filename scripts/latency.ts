// End-to-end latency of finished canvases: from the moment a source was submitted
// to the moment its last concept was written. This includes time spent waiting in
// the queue, chunking, the LLM calls, embeddings and any retries after 429/503s.
//
//   npx tsx scripts/latency.ts [--min 1500] [--max 6000]
//
// PRD target: under 8 seconds at p95 for a single-page input.
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { percentile } from "./measure-util";

type Row = { id: string; title: string; chars: number; nodes: number; seconds: number };

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

function describe(label: string, rows: Row[]) {
  const secs = rows.map((r) => r.seconds);
  const mean = secs.reduce((a, b) => a + b, 0) / (secs.length || 1);
  console.log(`\n${label}  (n = ${rows.length})`);
  if (rows.length === 0) return console.log("  no samples");
  console.log(`  p50  ${percentile(secs, 50).toFixed(1)} s`);
  console.log(`  p95  ${percentile(secs, 95).toFixed(1)} s`);
  console.log(`  max  ${Math.max(...secs).toFixed(1)} s`);
  console.log(`  mean ${mean.toFixed(1)} s`);
  if (rows.length < 20) console.log("  note: fewer than 20 samples, so p95 is just close to the slowest run");
}

async function main() {
  const min = arg("min", 1500);
  const max = arg("max", 6000);

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT s.id, s.title, length(s."rawText")::int AS chars,
           (SELECT count(*) FROM "Node" n WHERE n."sourceId" = s.id AND n."deletedAt" IS NULL)::int AS nodes,
           EXTRACT(EPOCH FROM (MAX(e."createdAt") - s."createdAt"))::float AS seconds
    FROM "Source" s
    JOIN "GraphEvent" e ON e."sourceId" = s.id AND e.type IN ('NODE_CREATED', 'NODE_MERGED')
    WHERE s.status = 'DONE' AND s.type <> 'synthetic'
    GROUP BY s.id
    ORDER BY s."createdAt"`;

  const band = rows.filter((r) => r.chars >= min && r.chars <= max);
  describe(`Single-page inputs (${min} to ${max} characters)`, band);
  describe("All finished canvases", rows);

  console.log("\nSlowest five in the page-sized band:");
  for (const r of [...band].sort((a, b) => b.seconds - a.seconds).slice(0, 5)) {
    console.log(`  ${r.seconds.toFixed(1).padStart(6)} s  ${String(r.chars).padStart(6)} chars  ${String(r.nodes).padStart(4)} nodes  ${r.title}`);
  }
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});