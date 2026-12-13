import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const s = await prisma.source.findFirst({ where: { id, userId }, select: { id: true, status: true, title: true } });
  return s ? NextResponse.json(s) : NextResponse.json({ error: "Not found" }, { status: 404 });
}