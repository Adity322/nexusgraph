
import { prisma } from "./db";
import { placeFresh } from "./layout";

// FR-15: give every live node that has no stored position one,
// without moving any node that already has a position.
// Called by the worker after each chunk.
export async function persistPlacements(sourceId: string): Promise<number> {
  const source = await prisma.source.findUnique({
    where: { id: sourceId },
    select: { title: true },
  });

  if (!source) return 0;

  const nodes = await prisma.node.findMany({
    where: { sourceId, deletedAt: null },
    select: {
      id: true,
      label: true,
      parentId: true,
      mentions: true,
      x: true,
      y: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const fill = placeFresh(source.title, nodes);

  if (fill.size === 0) return 0;

  const placements = [...fill];

  // Keep transactions small instead of updating all nodes together.
  const BATCH_SIZE = 100;
  let updatedCount = 0;

  for (let i = 0; i < placements.length; i += BATCH_SIZE) {
    const batch = placements.slice(i, i + BATCH_SIZE);

    const results = await prisma.$transaction(
      batch.map(([id, p]) =>
        prisma.node.updateMany({
          where: {
            id,
            sourceId,
            deletedAt: null,
            x: null,
          },
          data: {
            x: p.x,
            y: p.y,
          },
        })
      ),
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    updatedCount += results.reduce((sum, result) => sum + result.count, 0);
  }

  return updatedCount;
}

// "Reset layout": forget every stored position, then lay the whole tree out again.
export async function relayoutAll(sourceId: string): Promise<number> {
  await prisma.node.updateMany({
    where: { sourceId },
    data: { x: null, y: null },
  });

  return persistPlacements(sourceId);
}
