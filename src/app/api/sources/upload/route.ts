import { NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { prisma } from "@/lib/db";
import { ingestQueue } from "@/lib/queue";
import { getUserId } from "@/lib/session";
import { MAX_CHARS, MAX_FILE_BYTES } from "@/lib/limits";


export async function POST(req: Request) {
  const userId = await getUserId();
if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const title = String(form?.get("title") ?? "").trim();

  if (!(file instanceof File)) return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  if (file.size > MAX_FILE_BYTES) return NextResponse.json({ error: "File is larger than 10 MB" }, { status: 413 });

  const name = file.name.toLowerCase();
  const buf = Buffer.from(await file.arrayBuffer());
  let text = "";
  let type = "text";

  try {
    if (name.endsWith(".pdf")) {
      type = "pdf";
      const pdf = await getDocumentProxy(new Uint8Array(buf));
      const result = await extractText(pdf, { mergePages: true });
      text = result.text;
    } else if (name.endsWith(".docx")) {
      type = "docx";
      text = (await mammoth.extractRawText({ buffer: buf })).value;
    } else if (name.endsWith(".txt") || name.endsWith(".md")) {
      type = name.endsWith(".md") ? "md" : "text";
      text = buf.toString("utf8");
    } else {
      return NextResponse.json({ error: "Unsupported file type. Use PDF, DOCX, TXT or MD." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Could not read this file" }, { status: 422 });
  }

  text = text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (text.length < 20) {
    return NextResponse.json(
      { error: "No readable text found. Scanned (image-only) PDFs are not supported yet." },
      { status: 422 }
    );
  }
  const totalChars = text.length;
  const truncated = totalChars > MAX_CHARS;
  if (truncated) text = text.slice(0, MAX_CHARS);

  const source = await prisma.source.create({
    data: { title: title || file.name.replace(/\.[^.]+$/, ""), rawText: text, type, userId },
  });
  await ingestQueue.add("process", { sourceId: source.id });
  return NextResponse.json({ id: source.id, status: source.status, truncated, totalChars, usedChars: text.length }, { status: 202 });
}