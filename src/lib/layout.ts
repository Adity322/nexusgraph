export type CNode = { id: string; label: string; parentId: string | null; mentions: number };
export type Placed = CNode & { depth: number; x: number; y: number; isCenter?: boolean };

export const NODE_W = 220;
export const NODE_H = 64;
const GAP_X = 120;
const GAP_Y = 26;

export function layoutMindMap(title: string, nodes: CNode[]): Placed[] {
  const ids = new Set(nodes.map((n) => n.id));
  const kids = new Map<string, CNode[]>();
  const roots: CNode[] = [];
  for (const n of nodes) {
    if (n.parentId && ids.has(n.parentId)) {
      if (!kids.has(n.parentId)) kids.set(n.parentId, []);
      kids.get(n.parentId)!.push(n);
    } else {
      roots.push(n);
    }
  }

  const out: Placed[] = [];
  let cursor = 0;

  const place = (n: CNode, depth: number): number => {
    const children = kids.get(n.id) ?? [];
    let y: number;
    if (children.length === 0) {
      y = cursor;
      cursor += NODE_H + GAP_Y;
    } else {
      const ys = children.map((c) => place(c, depth + 1));
      y = (ys[0] + ys[ys.length - 1]) / 2;
    }
    out.push({ ...n, depth, x: depth * (NODE_W + GAP_X), y });
    return y;
  };

  if (roots.length === 1) {
    place(roots[0], 0);
    out.find((o) => o.id === roots[0].id)!.isCenter = true;
  } else if (roots.length > 1) {
    const ys = roots.map((r) => place(r, 1));
    const rootIds = new Set(roots.map((r) => r.id));
    for (const p of out) if (rootIds.has(p.id)) p.parentId = "__center__";
    out.push({
      id: "__center__", label: title, parentId: null, mentions: 1,
      depth: 0, x: 0, y: (ys[0] + ys[ys.length - 1]) / 2, isCenter: true,
    });
  }
  return out;
}