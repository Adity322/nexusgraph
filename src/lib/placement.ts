import { prisma } from "./db";
import { placeFresh } from "./layout";

// FR-15: give every live node that has no stored position one, without moving any node that has.
// Called by the worker after each chunk, so the canvas grows in place while extraction runs.
export async function persistPlacements(sourceId: string): Promise<number> {
  const source = await prisma.source.findUnique({ where: { id: sourceId }, select: { title: true } });
  if (!source) return 0;
  const nodes = await prisma.node.findMany({
    where: { sourceId, deletedAt: null },
    select: { id: true, label: true, parentId: true, mentions: true, x: true, y: true },
    orderBy: { createdAt: "asc" },
  });
  const fill = placeFresh(source.title, nodes);
  if (fill.size === 0) return 0;
  // `x: null` in the filter keeps this from overwriting a position the user set meanwhile
  await prisma.$transaction(
    [...fill].map(([id, p]) => prisma.node.updateMany({ where: { id, x: null }, data: { x: p.x, y: p.y } }))
  );
  return fill.size;
}

// "Reset layout": forget every stored position, then lay the whole tree out again and store it.
export async function relayoutAll(sourceId: string): Promise<number> {
  await prisma.node.updateMany({ where: { sourceId }, data: { x: null, y: null } });
  return persistPlacements(sourceId);
}
