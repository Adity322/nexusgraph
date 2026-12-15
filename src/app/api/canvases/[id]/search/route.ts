import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { embed } from "@/lib/llm";
import { getUserId } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const userId = await getUserId();
if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
const owns = await prisma.source.findFirst({ where: { id, userId }, select: { id: true } });
if (!owns) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 200);
  if (q.length < 2) return NextResponse.json({ matches: [], pathIds: [] });

  let vec: number[];
  try {
    vec = await embed(q);
  } catch {
    return NextResponse.json({ error: "Embedding failed" }, { status: 502 });
  }
  const lit = `[${vec.join(",")}]`;

  // nearest concepts in THIS canvas, by cosine distance (pgvector)
  const rows = await prisma.$queryRaw<{ id: string; label: string; sim: number }[]>`
    SELECT id, label, 1 - (embedding <=> ${lit}::vector) AS sim
    FROM "Node"
    WHERE "sourceId" = ${id} AND "deletedAt" IS NULL AND embedding IS NOT NULL
    ORDER BY embedding <=> ${lit}::vector
    LIMIT 8`;
  if (rows.length === 0) return NextResponse.json({ matches: [], pathIds: [] });

  // keep results close to the best score (scores between short labels are all fairly high)
  const best = Number(rows[0].sim);
  const matches = rows
    .filter((r) => Number(r.sim) >= best - 0.05)
    .slice(0, 6)
    .map((r) => ({ id: r.id, label: r.label, sim: Number(r.sim) }));

  // the relevant subgraph: matches + their ancestors + their direct children
  const all = await prisma.node.findMany({ where: { sourceId: id, deletedAt: null }, select: { id: true, parentId: true } });
  const parentOf = new Map(all.map((n) => [n.id, n.parentId]));
  const matchIds = new Set(matches.map((m) => m.id));
  const path = new Set<string>();
  for (const m of matches) {
    let cur: string | null | undefined = m.id;
    while (cur && !path.has(cur)) {
      path.add(cur);
      cur = parentOf.get(cur);
    }
  }
  for (const n of all) if (n.parentId && matchIds.has(n.parentId)) path.add(n.id);

  return NextResponse.json({ matches, pathIds: [...path] });
}