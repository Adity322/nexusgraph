import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const DIM = Number(process.env.EMBED_DIM ?? 768);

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

export async function embed(text: string): Promise<number[]> {
  const res = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
    config: { taskType: "SEMANTIC_SIMILARITY", outputDimensionality: DIM },
  });
  return normalize(res.embeddings![0].values!); // normalize truncated vectors
}

export async function extractTree(chunk: string): Promise<Tree> {
  const res = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL!,
    contents:
      "Extract a hierarchical concept tree from the text below.\n" +
      "Rules:\n" +
      '- Each label is a short noun phrase of 1-4 words naming ONE concept (e.g. "Supervised Learning"), never a sentence or verb phrase.\n' +
      '- No filler or grouping labels such as "Related Concepts", "Overview", "Introduction" or "Key Points".\n' +
      "- Use Title Case. Use the most standard name for each concept.\n" +
      "- The root is the main topic; children are its subtopics. Max depth 4.\n" +
      'Return JSON only: {"label": string, "children": [...]}.\n\n' +
      chunk,
    config: { responseMimeType: "application/json", temperature: 0.2 },
  });
  return clean(ConceptTree.parse(JSON.parse(res.text ?? "")));
}