import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { embed } from "@/lib/llm";

type Ctx = { params: Promise<{ id: string }> };

const Patch = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  icon: z.string().max(8).nullable().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
});

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { label, color, icon, x, y } = parsed.data;

  const node = await prisma.node.findUnique({ where: { id }, select: { label: true, sourceId: true } });
  if (!node) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.node.update({ where: { id }, data: { label, color, icon, x, y } });

  if (label && label !== node.label) {
    await prisma.graphEvent.create({
      data: { type: "NODE_RENAMED", payload: { nodeId: id, from: node.label, to: label, sourceId: node.sourceId } },
    });
    // keep the vector in sync with the new meaning (used later by semantic search)
    try {
      const vec = await embed(label);
      const lit = `[${vec.join(",")}]`;
      await prisma.$executeRaw`UPDATE "Node" SET embedding = ${lit}::vector WHERE id = ${id}`;
    } catch (e) {
      console.error("[nodes] re-embed failed", e);
    }
  }
  if (color !== undefined || icon !== undefined) {
    await prisma.graphEvent.create({
      data: { type: "NODE_STYLED", payload: { nodeId: id, color, icon, sourceId: node.sourceId } },
    });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { id } = await params;
  const node = await prisma.node.findUnique({ where: { id }, select: { label: true, sourceId: true } });
  if (!node) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // delete the node and everything below it (the FK would otherwise orphan the children)
  const all = await prisma.node.findMany({ where: { sourceId: node.sourceId }, select: { id: true, parentId: true } });
  const kids = new Map<string, string[]>();
  for (const n of all) if (n.parentId) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n.id]);
  const ids: string[] = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    ids.push(cur);
    stack.push(...(kids.get(cur) ?? []));
  }

  await prisma.node.deleteMany({ where: { id: { in: ids } } });
  await prisma.graphEvent.create({
    data: { type: "NODE_DELETED", payload: { nodeId: id, label: node.label, removed: ids.length, sourceId: node.sourceId } },
  });
  return NextResponse.json({ ok: true, removed: ids.length });
}