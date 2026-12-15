import "dotenv/config";
import { Worker } from "bullmq";
import { ZodError } from "zod";
import { prisma } from "../lib/db";
import { connection } from "../lib/queue";
import { chunkText, chunkSemantic } from "../lib/chunk";
import { extractTree, embed, embedMany, type Tree } from "../lib/llm";
import { Prisma } from "@prisma/client";
import { persistPlacements } from "../lib/placement";


const THRESHOLD = Number(process.env.MERGE_THRESHOLD ?? 0.95);
async function findSimilar(vec: number[], sourceId: string, exclude: string[]) {
  const lit = `[${vec.join(",")}]`;
  const notIn = exclude.length ? Prisma.sql`AND id NOT IN (${Prisma.join(exclude)})` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ id: string; label: string; sim: number }[]>`
    SELECT id, label, 1 - (embedding <=> ${lit}::vector) AS sim
    FROM "Node"
    WHERE "sourceId" = ${sourceId} AND "deletedAt" IS NULL AND embedding IS NOT NULL ${notIn}
    ORDER BY embedding <=> ${lit}::vector
    LIMIT 1`;
  return rows[0];
}

async function graft(
  tree: Tree,
  parentId: string | null,
  sourceId: string,
  ancestors: string[] = [],
  viaMerge?: string // id of the NODE_MERGED event whose target this node is being grafted under
) {
  const vec = await embed(tree.label);
  const hit = await findSimilar(vec, sourceId, ancestors);
  console.log(
    `[match] "${tree.label}" ~ "${hit?.label ?? "-"}" sim=${hit ? Number(hit.sim).toFixed(3) : "-"}`
  );
  let nodeId: string;
  let mergeEventId: string | undefined;

  if (hit && Number(hit.sim) >= THRESHOLD) {
    nodeId = hit.id;
    await prisma.node.update({ where: { id: nodeId }, data: { mentions: { increment: 1 } } });
    // parentId is where the incoming concept would have gone; History needs it to split the merge back apart
    const ev = await prisma.graphEvent.create({
      data: {
        type: "NODE_MERGED",
        sourceId,
        payload: { nodeId, label: tree.label, mergedInto: hit.label, sim: Number(hit.sim), parentId, sourceId },
      },
    });
    mergeEventId = ev.id;
  } else {
    const node = await prisma.node.create({ data: { label: tree.label, parentId, sourceId } });
    const lit = `[${vec.join(",")}]`;
    await prisma.$executeRaw`UPDATE "Node" SET embedding = ${lit}::vector WHERE id = ${node.id}`;
    nodeId = node.id;
    await prisma.graphEvent.create({
      data: {
        type: "NODE_CREATED",
        sourceId,
        // viaMerge ties this node to the merge it hangs under, so undoing that merge can move it along
        payload: { nodeId, label: tree.label, parentId, sourceId, ...(viaMerge ? { viaMerge } : {}) },
      },
    });
  }

  await prisma.citation.upsert({
    where: { nodeId_sourceId: { nodeId, sourceId } },
    create: { nodeId, sourceId },
    update: {},
  });

  for (const child of tree.children) {
    await graft(child, nodeId, sourceId, [...ancestors, nodeId], mergeEventId);
  }
}

const worker = new Worker(
  "ingest",
  async (job) => {
    const { sourceId } = job.data as { sourceId: string };
    const source = await prisma.source.findUniqueOrThrow({ where: { id: sourceId } });
    await prisma.source.update({ where: { id: sourceId }, data: { status: "PROCESSING" } });

    // FR-4: split where the meaning changes; fall back to plain paragraphs if embedding fails
    let chunks: string[];
    try {
      chunks = await chunkSemantic(source.rawText, embedMany);
    } catch (e) {
      console.error("[worker] semantic chunking failed, using paragraph chunks:", e instanceof Error ? e.message : e);
      chunks = chunkText(source.rawText);
    }
    console.log(`[worker] source ${sourceId}: ${source.rawText.length} chars -> ${chunks.length} chunks`);

    for (const chunk of chunks) {
      let tree: Tree;
      try {
        tree = await extractTree(chunk);
      } catch (e) {
        // FR-6: malformed LLM output is logged and skipped; API/rate-limit errors are rethrown so BullMQ retries
        if (e instanceof SyntaxError || e instanceof ZodError) {
          console.error(`[worker] malformed LLM output for source ${sourceId}, skipping chunk`, e.message);
          continue;
        }
        throw e;
      }
      await graft(tree, null, sourceId);
      // FR-15: place only what this chunk added; nodes already on the canvas keep their positions
      try {
        await persistPlacements(sourceId);
      } catch (e) {
        // layout is cosmetic: never fail (and re-run) an extraction because of it; the client lays out unplaced nodes itself
        console.error("[worker] placement failed:", e instanceof Error ? e.message : e);
      }
    }

    await prisma.source.update({ where: { id: sourceId }, data: { status: "DONE" } });
  },
  { connection, concurrency: 1 }
);

worker.on("failed", async (job, err) => {
  console.error("[worker] job failed:", err.message);
  if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
    await prisma.source.update({ where: { id: job.data.sourceId }, data: { status: "FAILED" } });
  }
});

console.log("[worker] listening for ingest jobs");