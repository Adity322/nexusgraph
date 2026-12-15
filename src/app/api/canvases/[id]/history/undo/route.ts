import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getUserId } from "@/lib/session";
import { HistoryError, undoLatest } from "@/lib/history";

const Body = z.object({ eventId: z.string().min(1).max(64).optional() });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const owns = await prisma.source.findFirst({ where: { id, userId }, select: { id: true } });
  if (!owns) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  try {
    return NextResponse.json({ ok: true, ...(await undoLatest(id, parsed.data.eventId)) });
  } catch (e) {
    if (e instanceof HistoryError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error("[history] undo failed", e);
    return NextResponse.json({ error: "Could not undo that change" }, { status: 500 });
  }
}
