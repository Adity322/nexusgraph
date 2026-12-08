import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";


export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await prisma.source.findUnique({ where: { id }, select: { id: true, status: true, title: true } });
  return s ? NextResponse.json(s) : NextResponse.json({ error: "Not found" }, { status: 404 });
}