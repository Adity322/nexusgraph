export type CNode = {
  id: string;
  label: string;
  parentId: string | null;
  mentions: number;
  x?: number | null;
  y?: number | null;
  color?: string | null;
  icon?: string | null;
};

export type Placed = Omit<CNode, "x" | "y"> & {
  depth: number;
  x: number;
  y: number;
  isCenter?: boolean;
};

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
    let autoY: number;
    if (children.length === 0) {
      autoY = cursor;
      cursor += NODE_H + GAP_Y;
    } else {
      const ys = children.map((c) => place(c, depth + 1));
      autoY = (ys[0] + ys[ys.length - 1]) / 2;
    }
    const autoX = depth * (NODE_W + GAP_X);
    const saved = n.x != null && n.y != null;
    const { x: _sx, y: _sy, ...rest } = n;
    void _sx;
    void _sy;
    out.push({ ...rest, depth, x: saved ? (n.x as number) : autoX, y: saved ? (n.y as number) : autoY });
    return autoY;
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