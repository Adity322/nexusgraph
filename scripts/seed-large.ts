// Creates one synthetic canvas with many nodes so you can test how the map
// behaves at scale (PRD: smooth interaction up to 2,000 rendered nodes).
// The nodes have no embeddings, so search will not work on this canvas.
//
//   npx tsx scripts/seed-large.ts --email you@example.com [--nodes 2000] [--seed 1]
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import { relayoutAll } from "../src/lib/placement";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

// small seeded random generator so a run can be repeated exactly
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const email = arg("email");
  const count = Number(arg("nodes") ?? 2000);
  const random = rng(Number(arg("seed") ?? 1));
  if (!email || !Number.isFinite(count) || count < 1) {
    console.error("usage: npx tsx scripts/seed-large.ts --email you@example.com [--nodes 2000] [--seed 1]");
    process.exit(1);
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No account with the email ${email}. Sign up in the app first.`);

  const source = await prisma.source.create({
    data: {
      title: `Perf test, ${count} nodes`,
      rawText: "synthetic data for performance testing",
      type: "synthetic",
      status: "DONE",
      userId: user.id,
    },
  });

  // a tree with up to 6 children per node and at most 7 levels
  const MAX_CHILDREN = 6;
  const MAX_DEPTH = 6;
  const ids: string[] = [];
  const parents: (string | null)[] = [];
  const depth: number[] = [];
  const kids: number[] = [];
  const open: number[] = []; // indexes of nodes that can still take children

  for (let i = 0; i < count; i++) {
    ids.push(randomUUID());
    if (i === 0) {
      parents.push(null);
      depth.push(0);
    } else {
      const pick = Math.floor(random() * open.length);
      const p = open[pick];
      parents.push(ids[p]);
      depth.push(depth[p] + 1);
      if (++kids[p] >= MAX_CHILDREN) {
        open[pick] = open[open.length - 1];
        open.pop();
      }
    }
    kids.push(0);
    if (depth[i] < MAX_DEPTH) open.push(i);
  }

  const base = Date.now();
  for (let start = 0; start < count; start += 500) {
    const end = Math.min(count, start + 500);
    await prisma.node.createMany({
      data: Array.from({ length: end - start }, (_, k) => {
        const i = start + k;
        return {
          id: ids[i],
          label: i === 0 ? "Synthetic root" : `Concept ${i}`,
          parentId: parents[i],
          sourceId: source.id,
          createdAt: new Date(base + i),
        };
      }),
    });
  }

  const t0 = Date.now();
  await relayoutAll(source.id);
  console.log(`Created ${count} nodes. Initial layout took ${Date.now() - t0} ms.`);
  console.log(`Open it in the app: /canvas/${source.id}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});