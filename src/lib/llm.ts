import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  httpOptions: { apiVersion: "v1beta" },
});
const DIM = Number(process.env.EMBED_DIM ?? 768);
const MODELS = [process.env.GEMINI_MODEL, process.env.GEMINI_FALLBACK_MODEL].filter(
  (m): m is string => Boolean(m)
);

export type Tree = { label: string; children: Tree[] };

export const ConceptTree: z.ZodType<Tree> = z.lazy(() =>
  z.object({
    label: z.string().min(1),
    children: z.array(ConceptTree).default([]),
  })
) as z.ZodType<Tree>;

function normalize(v: number[]) {
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

function clean(t: Tree): Tree {
  return { label: t.label.trim(), children: t.children.map(clean) };
}

function isOverloaded(e: unknown) {
  const status = (e as { status?: number })?.status;
  if (status === 429 || status === 503) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /"code":\s*(429|503)|UNAVAILABLE|RESOURCE_EXHAUSTED/.test(msg);
}

async function generate(contents: string) {
  if (MODELS.length === 0) throw new Error("GEMINI_MODEL is not set in .env");
  let lastErr: unknown;
  for (const model of MODELS) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: { responseMimeType: "application/json", temperature: 0.2 },
      });
    } catch (e) {
      lastErr = e;
      if (!isOverloaded(e)) throw e; // real errors (bad key, 404) surface immediately
      console.warn(`[llm] ${model} overloaded/rate-limited, trying next model`);
    }
  }
  throw lastErr; // every model busy: BullMQ retries the whole job with backoff
}

export async function embed(text: string): Promise<number[]> {
  const res = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
    config: { taskType: "SEMANTIC_SIMILARITY", outputDimensionality: DIM },
  });
  return normalize(res.embeddings![0].values!); // normalize truncated vectors
}

/** Embeds many texts with few requests (used by the semantic chunker). */
export async function embedMany(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const res = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: texts.slice(i, i + 50),
      config: { taskType: "SEMANTIC_SIMILARITY", outputDimensionality: DIM },
    });
    for (const e of res.embeddings ?? []) out.push(normalize(e.values ?? []));
  }
  if (out.length !== texts.length) throw new Error("embedding count mismatch");
  return out;
}

export async function extractTree(chunk: string): Promise<Tree> {
  const res = await generate(
    "Extract a hierarchical concept tree from the text below.\n" +
      "Rules:\n" +
      '- Each label is a short noun phrase of 1-4 words naming ONE concept (e.g. "Supervised Learning"), never a sentence or verb phrase.\n' +
      '- No filler or grouping labels such as "Related Concepts", "Overview", "Introduction" or "Key Points".\n' +
      "- Use Title Case. Use the most standard name for each concept.\n" +
      "- The root is the main topic; children are its subtopics. Max depth 4.\n" +
      'Return JSON only: {"label": string, "children": [...]}.\n\n' +
      chunk
  );
  return clean(ConceptTree.parse(JSON.parse(res.text ?? "")));
}