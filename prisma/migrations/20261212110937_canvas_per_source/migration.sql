/*
  Warnings:

  - Added the required column `sourceId` to the `Node` table without a default value. This is not possible if the table is not empty.

*/

-- AlterTable
ALTER TABLE "Node" ADD COLUMN     "mentions" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "sourceId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Node_sourceId_idx" ON "Node"("sourceId");

-- AddForeignKey
ALTER TABLE "Node" ADD CONSTRAINT "Node_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;
