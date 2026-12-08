export function chunkText(text: string, max = 1500): string[] {
  const paras = text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  const flush = () => { if (cur) { chunks.push(cur); cur = ""; } };

  for (const p of paras) {
    const pieces = p.length > max ? p.match(new RegExp(`.{1,${max}}(\\s|$)`, "gs")) ?? [p] : [p];
    for (const piece of pieces) {
      if (cur && cur.length + piece.length + 2 > max) flush();
      cur += (cur ? "\n\n" : "") + piece.trim();
    }
  }
  flush();
  return chunks;
}