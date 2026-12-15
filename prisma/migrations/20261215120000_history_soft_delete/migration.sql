-- FR-12: soft deletes + per-canvas history with undo

-- AlterTable
ALTER TABLE "Node" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "GraphEvent" ADD COLUMN     "sourceId" TEXT,
ADD COLUMN     "undoneAt" TIMESTAMP(3);

-- Backfill: existing events kept their canvas id inside the payload.
-- Only link to canvases that still exist, otherwise the foreign key below would fail.
UPDATE "GraphEvent" e
SET "sourceId" = s."id"
FROM "Source" s
WHERE s."id" = e."payload"->>'sourceId';

-- CreateIndex
CREATE INDEX "GraphEvent_sourceId_createdAt_idx" ON "GraphEvent"("sourceId", "createdAt");

-- AddForeignKey
ALTER TABLE "GraphEvent" ADD CONSTRAINT "GraphEvent_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;
