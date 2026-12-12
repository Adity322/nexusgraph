import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params;
  const source = await prisma.source.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      nodes: {
        select: { id: true, label: true, parentId: true, mentions: true, x: true, y: true, color: true, icon: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(source);
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    await prisma.source.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}