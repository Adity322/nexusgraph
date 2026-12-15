import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";
import { relayoutAll } from "@/lib/placement";

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const owns = await prisma.source.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // FR-15: a reset is the one case where everything moves: lay the whole tree out again and store it
  const count = await relayoutAll(id);
  return NextResponse.json({ ok: true, count });
}
