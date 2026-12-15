import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { embed } from "@/lib/llm";
import { getUserId } from "@/lib/session";
import { patchNode, softDeleteSubtree } from "@/lib/history";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  icon: z.string().max(8).nullable().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});

async function findOwned(id: string, userId: string) {
  return prisma.node.findFirst({
    where: { id, deletedAt: null, source: { userId } },
    select: { label: true, color: true, icon: true, sourceId: true },
  });
}

export async function PATCH(req: Request, { params }: Ctx) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { label, color, icon, x, y } = parsed.data;

  const node = await findOwned(id, userId);
  if (!node) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // FR-12: edits are logged with their previous values (see patchNode)
  const { renamed } = await patchNode(id, node, { label, color, icon, x, y });

  if (renamed && label) {
    try {
      const vec = await embed(label);
      const lit = `[${vec.join(",")}]`;
      await prisma.$executeRaw`UPDATE "Node" SET embedding = ${lit}::vector WHERE id = ${id}`;
    } catch (e) {
      console.error("[nodes] re-embed failed", e);
    }
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const node = await findOwned(id, userId);
  if (!node) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // FR-12: soft delete, so History can restore it
  const ids = await softDeleteSubtree(node.sourceId, id, node.label);
  return NextResponse.json({ ok: true, removed: ids.length });
}