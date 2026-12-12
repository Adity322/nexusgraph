import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await prisma.node.updateMany({ where: { sourceId: id }, data: { x: null, y: null } });
  return NextResponse.json({ ok: true, count: r.count });
}