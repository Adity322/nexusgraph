import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await prisma.source.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      _count: { select: { nodes: { where: { deletedAt: null } } } },
      // just the top three levels (root, its children, their children): enough to draw a real
      // miniature of the map on the dashboard without sending every concept of every canvas
      nodes: {
        where: {
          deletedAt: null,
          OR: [{ parentId: null }, { parent: { parentId: null } }, { parent: { parent: { parentId: null } } }],
        },
        orderBy: { createdAt: "asc" },
        take: 40,
        select: { id: true, label: true, parentId: true },
      },
    },
  });
  return NextResponse.json({
    canvases: rows.map((r) => ({
      id: r.id, title: r.title, status: r.status, createdAt: r.createdAt, nodeCount: r._count.nodes,
      nodes: r.nodes,
    })),
  });
}