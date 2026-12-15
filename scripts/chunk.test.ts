import { test } from "node:test";
import assert from "node:assert/strict";
import { chunkSemantic, groupUnits, planChunks, splitSentences, SPLIT_DEFAULTS } from "../src/lib/chunk";

// Deterministic stand-in for real embeddings: hashed bag of words, unit length.
// Texts that share vocabulary get similar vectors, which is all the chunker needs.
function fakeEmbed(texts: string[]): Promise<number[][]> {
  const dim = 128;
  return Promise.resolve(
    texts.map((t) => {
      const v = new Array(dim).fill(0);
      for (const w of t.toLowerCase().match(/[a-z]+/g) ?? []) {
        let h = 0;
        for (const ch of w) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        v[h % dim] += 1;
      }
      const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
      return v.map((x) => x / n);
    })
  );
}

const TOPICS: Record<string, string[]> = {
  biology: ["photosynthesis", "chlorophyll", "chloroplast", "glucose", "stomata", "carbon", "sunlight", "leaf", "enzyme", "membrane"],
  finance: ["mortgage", "interest", "inflation", "dividend", "portfolio", "equity", "bond", "credit", "yield", "budget"],
  music: ["guitar", "melody", "chord", "tempo", "rhythm", "harmony", "scale", "octave", "drummer", "lyrics"],
};

function topicText(topic: string, sentences: number, seed: number): string {
  const words = TOPICS[topic];
  let x = seed;
  const rnd = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out: string[] = [];
  for (let i = 0; i < sentences; i++) {
    const pick = Array.from({ length: 6 }, () => words[Math.floor(rnd() * words.length)]);
    out.push(`The ${pick[0]} and the ${pick[1]} relate to ${pick[2]} through ${pick[3]} with ${pick[4]} and ${pick[5]}.`);
  }
  return out.join(" ");
}

test("short text stays one chunk and makes no embedding calls", async () => {
  let calls = 0;
  const out = await chunkSemantic("A short note about plants.", async (t) => {
    calls++;
    return fakeEmbed(t);
  });
  assert.deepEqual(out, ["A short note about plants."]);
  assert.equal(calls, 0);
});

test("empty text gives no chunks", async () => {
  assert.deepEqual(await chunkSemantic("   \n  ", fakeEmbed), []);
});

test("cuts at topic changes and respects the size limits", async () => {
  const text = [topicText("biology", 26, 1), topicText("finance", 26, 2), topicText("music", 26, 3)].join("\n\n");
  const chunks = await chunkSemantic(text, fakeEmbed);

  assert.ok(chunks.length >= 3, `expected at least 3 chunks, got ${chunks.length}`);
  for (const c of chunks) assert.ok(c.length <= SPLIT_DEFAULTS.maxChars + 300, `chunk too long: ${c.length}`);

  // every chunk should be dominated by a single topic
  for (const c of chunks) {
    const counts = Object.entries(TOPICS).map(([, ws]) => ws.reduce((n, w) => n + (c.match(new RegExp(w, "g"))?.length ?? 0), 0));
    const total = counts.reduce((a, b) => a + b, 0);
    assert.ok(Math.max(...counts) / total >= 0.9, `mixed-topic chunk: ${counts.join("/")}`);
  }
  // nothing is lost: all words survive
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  assert.equal(norm(chunks.join(" ")).length, norm(text).length);
});

test("one long single-topic text is split by size, not left whole", async () => {
  const chunks = await chunkSemantic(topicText("biology", 90, 7), fakeEmbed);
  assert.ok(chunks.length >= 2);
  for (const c of chunks) assert.ok(c.length <= SPLIT_DEFAULTS.maxChars + 300);
});

test("text without punctuation still splits on newlines", () => {
  const lines = Array.from({ length: 40 }, (_, i) => `bullet point number ${i} about something`).join("\n");
  const s = splitSentences(lines);
  assert.equal(s.length, 40);
  assert.ok(groupUnits(s).length < 40);
});

test("planChunks never returns an empty chunk", () => {
  const units = Array.from({ length: 12 }, (_, i) => `unit ${i} `.repeat(60));
  const vecs = units.map((_, i) => (i % 2 ? [1, 0] : [0, 1]));
  const out = planChunks(units, vecs);
  assert.ok(out.every((c) => c.trim().length > 0));
});
