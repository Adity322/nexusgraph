import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await prisma.source.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, status: true, createdAt: true, _count: { select: { nodes: true } } },
  });
  return NextResponse.json({
    canvases: rows.map((r) => ({
      id: r.id, title: r.title, status: r.status, createdAt: r.createdAt, nodeCount: r._count.nodes,
    })),
  });
}