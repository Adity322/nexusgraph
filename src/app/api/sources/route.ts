import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { ingestQueue } from "@/lib/queue";
import { getUserId } from "@/lib/session";

const Body = z.object({
  title: z.string().min(1).max(200).default("Untitled"),
  text: z.string().min(20),
});

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Provide text (20+ chars)" }, { status: 400 });

  const { title, text } = parsed.data;
  const source = await prisma.source.create({ data: { title, rawText: text, type: "text", userId } });
  await ingestQueue.add("process", { sourceId: source.id });
  return NextResponse.json({ id: source.id, status: source.status }, { status: 202 });
}