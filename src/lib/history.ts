import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { persistPlacements } from "./placement";

// FR-12: per-canvas history with undo.
//
// Every structural change is a GraphEvent. Undo works like an editor's: it reverts the most recent
// change that has not been undone yet, never one in the middle, so a revert can never collide with
// a later edit (renaming a node that was since deleted, restoring under a parent that is gone, ...).

export const UNDOABLE_TYPES = ["NODE_RENAMED", "NODE_STYLED", "NODE_DELETED", "NODE_MERGED"] as const;
type Payload = Record<string, unknown>;

const isObj = (v: unknown): v is Payload => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

// Older events were logged before undo existed and may not carry what is needed to revert them.
export function isUndoable(type: string, payload: unknown): boolean {
  if (!isObj(payload) || !str(payload.nodeId)) return false;
  switch (type) {
    case "NODE_RENAMED":
      return str(payload.from);
    case "NODE_STYLED":
      return isObj(payload.from);
    case "NODE_DELETED":
      return Array.isArray(payload.ids) && payload.ids.length > 0 && payload.ids.every(str);
    case "NODE_MERGED":
      return str(payload.label) && "parentId" in payload; // parentId may be null (a top-level concept)
    default:
      return false;
  }
}

export class HistoryError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export type HistoryItem = {
  id: string;
  type: string;
  payload: unknown;
  createdAt: Date;
  undoneAt: Date | null;
  undoable: boolean;
};

async function latestUndoable(sourceId: string) {
  const rows = await prisma.graphEvent.findMany({
    where: { sourceId, undoneAt: null, type: { in: [...UNDOABLE_TYPES] } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.find((r) => isUndoable(r.type, r.payload)) ?? null;
}

export async function listHistory(sourceId: string) {
  const [rows, next] = await Promise.all([
    prisma.graphEvent.findMany({
      // NODE_CREATED is the extraction's own bookkeeping: kept for audit, too noisy for the panel
      where: { sourceId, type: { in: [...UNDOABLE_TYPES] } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    latestUndoable(sourceId),
  ]);
  const events: HistoryItem[] = rows.map((r) => ({
    id: r.id,
    type: r.type,
    payload: r.payload,
    createdAt: r.createdAt,
    undoneAt: r.undoneAt,
    undoable: !r.undoneAt && isUndoable(r.type, r.payload),
  }));
  return { events, nextUndoId: next?.id ?? null };
}

type Deps = { embed?: (text: string) => Promise<number[]> };

async function reembed(nodeId: string, label: string, deps: Deps) {
  try {
    const embed = deps.embed ?? (await import("./llm")).embed;
    const lit = `[${(await embed(label)).join(",")}]`;
    await prisma.$executeRaw`UPDATE "Node" SET embedding = ${lit}::vector WHERE id = ${nodeId}`;
  } catch (e) {
    console.error("[history] re-embed failed", e);
  }
}

function subtree(rows: { id: string; parentId: string | null }[], rootIds: string[]): string[] {
  const kids = new Map<string, string[]>();
  for (const n of rows) if (n.parentId) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n.id]);
  const out: string[] = [];
  const stack = [...rootIds];
  while (stack.length) {
    const cur = stack.pop()!;
    out.push(cur);
    stack.push(...(kids.get(cur) ?? []));
  }
  return out;
}

// --- changes that write history -------------------------------------------------------------

type NodeState = { label: string; color: string | null; icon: string | null; sourceId: string };
export type NodePatch = { label?: string; color?: string | null; icon?: string | null; x?: number; y?: number };

// Apply an edit and log it with the previous values, so it can be put back. Position-only edits are not history.
export async function patchNode(id: string, node: NodeState, patch: NodePatch): Promise<{ renamed: boolean }> {
  const { label, color, icon, x, y } = patch;
  const renamed = !!label && label !== node.label;
  const from: Record<string, string | null> = {};
  const to: Record<string, string | null> = {};
  if (color !== undefined && color !== node.color) {
    from.color = node.color;
    to.color = color;
  }
  if (icon !== undefined && icon !== node.icon) {
    from.icon = node.icon;
    to.icon = icon;
  }
  const { sourceId } = node;
  await prisma.$transaction([
    prisma.node.update({ where: { id }, data: { label, color, icon, x, y } }),
    ...(renamed
      ? [prisma.graphEvent.create({ data: { type: "NODE_RENAMED", sourceId, payload: { nodeId: id, from: node.label, to: label!, sourceId } } })]
      : []),
    ...(Object.keys(to).length
      ? [prisma.graphEvent.create({ data: { type: "NODE_STYLED", sourceId, payload: { nodeId: id, label: node.label, from, to, sourceId } } })]
      : []),
  ]);
  return { renamed };
}

// Soft delete: the concept and everything under it get a deletedAt stamp, nothing is removed,
// so the rows keep their positions and citations and undo can bring them straight back.
export async function softDeleteSubtree(sourceId: string, nodeId: string, label: string): Promise<string[]> {
  const live = await prisma.node.findMany({ where: { sourceId, deletedAt: null }, select: { id: true, parentId: true } });
  const ids = subtree(live, [nodeId]);
  await prisma.$transaction([
    prisma.node.updateMany({ where: { id: { in: ids } }, data: { deletedAt: new Date() } }),
    prisma.graphEvent.create({
      data: { type: "NODE_DELETED", sourceId, payload: { nodeId, label, removed: ids.length, ids, sourceId } },
    }),
  ]);
  return ids;
}

export type UndoResult = { type: string; eventId: string; restored?: number };

export async function undoLatest(sourceId: string, eventId?: string, deps: Deps = {}): Promise<UndoResult> {
  const source = await prisma.source.findUnique({ where: { id: sourceId }, select: { status: true } });
  if (!source) throw new HistoryError(404, "Not found");
  if (source.status === "PENDING" || source.status === "PROCESSING") {
    throw new HistoryError(409, "Wait for extraction to finish before undoing.");
  }

  const ev = await latestUndoable(sourceId);
  if (!ev) throw new HistoryError(404, "Nothing to undo.");
  if (eventId && eventId !== ev.id) throw new HistoryError(409, "Only the most recent change can be undone.");
  const p = ev.payload as Payload;
  const nodeId = p.nodeId as string;

  // for a merge, the new concept's embedding is computed up front so the transaction stays short
  let mergedVec: string | null = null;
  if (ev.type === "NODE_MERGED") {
    try {
      const embed = deps.embed ?? (await import("./llm")).embed;
      mergedVec = `[${(await embed(p.label as string)).join(",")}]`;
    } catch (e) {
      console.error("[history] embedding for un-merged concept failed", e);
    }
  }

  let restored: number | undefined;
  let renamedTo: string | null = null;
  let needsPlacement = false;

  await prisma.$transaction(async (tx) => {
    // claim the event first: two quick undo clicks cannot both revert it
    const claim = await tx.graphEvent.updateMany({ where: { id: ev.id, undoneAt: null }, data: { undoneAt: new Date() } });
    if (claim.count === 0) throw new HistoryError(409, "That change was already undone.");

    const alive = (id: string) => tx.node.findFirst({ where: { id, sourceId, deletedAt: null } });

    switch (ev.type) {
      case "NODE_RENAMED": {
        if (!(await alive(nodeId))) throw new HistoryError(409, "That concept no longer exists.");
        renamedTo = p.from as string;
        await tx.node.update({ where: { id: nodeId }, data: { label: renamedTo } });
        break;
      }
      case "NODE_STYLED": {
        if (!(await alive(nodeId))) throw new HistoryError(409, "That concept no longer exists.");
        const from = p.from as Payload;
        const data: Prisma.NodeUpdateInput = {};
        if ("color" in from) data.color = (from.color as string | null) ?? null;
        if ("icon" in from) data.icon = (from.icon as string | null) ?? null;
        await tx.node.update({ where: { id: nodeId }, data });
        break;
      }
      case "NODE_DELETED": {
        const r = await tx.node.updateMany({
          where: { id: { in: p.ids as string[] }, sourceId, deletedAt: { not: null } },
          data: { deletedAt: null },
        });
        restored = r.count;
        needsPlacement = true; // a reset-layout while it was deleted may have cleared its position
        break;
      }
      case "NODE_MERGED": {
        const target = await tx.node.findFirst({ where: { id: nodeId, sourceId, deletedAt: null } });
        if (!target) throw new HistoryError(409, "The concept this was merged into no longer exists.");

        // where the incoming concept would have gone; fall back to the merge target's own parent
        let parentId: string | null = null;
        if (str(p.parentId)) parentId = (await alive(p.parentId))?.id ?? target.parentId;

        const created = await tx.node.create({
          data: { label: p.label as string, parentId, sourceId, mentions: 1 },
        });
        if (mergedVec) await tx.$executeRaw`UPDATE "Node" SET embedding = ${mergedVec}::vector WHERE id = ${created.id}`;
        await tx.citation.create({ data: { nodeId: created.id, sourceId } });
        await tx.node.update({ where: { id: nodeId }, data: { mentions: Math.max(1, target.mentions - 1) } });

        // children that were grafted under the merge target by this same merge move to the new concept
        const made = await tx.graphEvent.findMany({
          where: { sourceId, type: "NODE_CREATED", payload: { path: ["viaMerge"], equals: ev.id } },
          select: { payload: true },
        });
        const candidateIds = made.map((m) => (m.payload as Payload).nodeId).filter(str);
        if (candidateIds.length) {
          const live = await tx.node.findMany({ where: { sourceId, deletedAt: null }, select: { id: true, parentId: true } });
          const direct = live.filter((n) => candidateIds.includes(n.id) && n.parentId === nodeId).map((n) => n.id);
          if (direct.length) {
            await tx.node.updateMany({ where: { id: { in: direct } }, data: { parentId: created.id } });
            // their old positions were relative to the merge target: clear them so they are placed under the new concept
            await tx.node.updateMany({ where: { id: { in: subtree(live, direct) } }, data: { x: null, y: null } });
          }
        }
        await tx.graphEvent.create({
          data: { type: "NODE_CREATED", sourceId, payload: { nodeId: created.id, label: created.label, parentId, sourceId, viaUndo: ev.id } },
        });
        needsPlacement = true;
        break;
      }
      default:
        throw new HistoryError(400, "This change cannot be undone.");
    }
  });

  if (renamedTo) await reembed(nodeId, renamedTo, deps);
  if (needsPlacement) await persistPlacements(sourceId);
  return { type: ev.type, eventId: ev.id, restored };
}
