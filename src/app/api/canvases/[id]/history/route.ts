import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";
import { listHistory } from "@/lib/history";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const owns = await prisma.source.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json(await listHistory(id));
}
