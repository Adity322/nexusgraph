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

// Top-down layout: each level is a horizontal row, so the map grows sideways
// instead of into one tall column.
const SLOT = NODE_W + 36; // horizontal space reserved per node
const ROW = NODE_H + 70; // vertical distance between levels
const GRID_COLS = 4; // a parent with many leaf children wraps them into rows of this size
const CENTER_ID = "__center__";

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
  if (roots.length === 0) return [];

  // a single root is the center; several roots hang off a synthetic center
  const synthetic = roots.length > 1;
  const top: CNode = synthetic
    ? { id: CENTER_ID, label: title, parentId: null, mentions: 1 }
    : roots[0];
  if (synthetic) kids.set(CENTER_ID, roots);

  const childrenOf = (n: CNode) => kids.get(n.id) ?? [];
  const isLeafGroup = (n: CNode) => {
    const c = childrenOf(n);
    return c.length > GRID_COLS && c.every((k) => childrenOf(k).length === 0);
  };

  // width each subtree needs
  const widths = new Map<string, number>();
  const widthOf = (n: CNode): number => {
    const c = childrenOf(n);
    let w: number;
    if (c.length === 0) w = SLOT;
    else if (isLeafGroup(n)) w = GRID_COLS * SLOT;
    else w = Math.max(SLOT, c.reduce((s, k) => s + widthOf(k), 0));
    widths.set(n.id, w);
    return w;
  };
  widthOf(top);

  const out: Placed[] = [];
  const push = (n: CNode, depth: number, cx: number, y: number) => {
    const saved = n.x != null && n.y != null;
    const { x: _sx, y: _sy, ...rest } = n;
    void _sx;
    void _sy;
    out.push({
      ...rest,
      depth,
      x: saved ? (n.x as number) : cx - NODE_W / 2,
      y: saved ? (n.y as number) : y,
    });
  };

  // x0 = left edge of the space given to this subtree, y = this node's row
  const place = (n: CNode, depth: number, x0: number, y: number) => {
    const w = widths.get(n.id)!;
    push(n, depth, x0 + w / 2, y);
    const c = childrenOf(n);
    if (c.length === 0) return;

    if (isLeafGroup(n)) {
      c.forEach((k, i) => {
        const col = i % GRID_COLS;
        const row = Math.floor(i / GRID_COLS);
        const inRow = Math.min(GRID_COLS, c.length - row * GRID_COLS);
        const offset = ((GRID_COLS - inRow) * SLOT) / 2; // centre a short last row
        push(k, depth + 1, x0 + offset + col * SLOT + SLOT / 2, y + (row + 1) * ROW);
      });
      return;
    }

    const total = c.reduce((s, k) => s + widths.get(k.id)!, 0);
    let cursor = x0 + (w - total) / 2;
    for (const k of c) {
      place(k, depth + 1, cursor, y + ROW);
      cursor += widths.get(k.id)!;
    }
  };
  place(top, 0, 0, 0);

  const placedTop = out.find((o) => o.id === top.id)!;
  placedTop.isCenter = true;
  if (synthetic) {
    for (const p of out) if (p.parentId === null && p.id !== CENTER_ID) p.parentId = CENTER_ID;
  }
  return out;
}

// ---------------------------------------------------------------------------
// FR-15: incremental re-layout
//
// A node that already has a stored position is never touched. Only nodes with no
// position (new ones) are placed: under their parent, in the first free slot to
// the right of whatever is already there. The first extraction, when nothing is
// positioned yet, falls back to the full tidy-tree layout above.
// ---------------------------------------------------------------------------

export type Pos = { x: number; y: number };

const hasPos = (n: CNode) => n.x != null && n.y != null;
const COLLIDE_X = NODE_W + 24; // centres closer than this on the same row overlap
const COLLIDE_Y = NODE_H + 24;

export function placeFresh(title: string, nodes: CNode[]): Map<string, Pos> {
  const out = new Map<string, Pos>();
  const fresh = nodes.filter((n) => !hasPos(n));
  if (fresh.length === 0) return out;

  const pinned = nodes.filter(hasPos);
  if (pinned.length === 0) {
    // nothing to preserve: lay the whole tree out
    for (const p of layoutMindMap(title, nodes)) if (p.id !== CENTER_ID) out.set(p.id, { x: p.x, y: p.y });
    return out;
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const depthOf = (n: CNode): number => {
    let d = 0;
    let cur: CNode | undefined = n;
    const seen = new Set<string>();
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
      d++;
    }
    return d;
  };

  // everything already on the canvas, as occupied rectangles (top-left origin, like the stored x/y)
  const taken: Pos[] = pinned.map((n) => ({ x: n.x as number, y: n.y as number }));
  const posOf = (id: string): Pos | undefined => {
    const n = byId.get(id);
    return n && hasPos(n) ? { x: n.x as number, y: n.y as number } : out.get(id);
  };
  const free = (x: number, y: number) => !taken.some((t) => Math.abs(t.x - x) < COLLIDE_X && Math.abs(t.y - y) < COLLIDE_Y);

  // parents before children, so a new child can hang under a new parent placed a moment ago
  const order = fresh.map((n) => ({ n, d: depthOf(n) })).sort((a, b) => a.d - b.d);
  const rootYs = pinned.filter((n) => !n.parentId || !byId.has(n.parentId)).map((n) => n.y as number);

  for (const { n } of order) {
    const parent = n.parentId ? posOf(n.parentId) : undefined;
    let x: number;
    let y: number;
    if (parent) {
      y = parent.y + ROW;
      const sibs = nodes
        .filter((s) => s.parentId === n.parentId && s.id !== n.id)
        .map((s) => posOf(s.id))
        .filter((p): p is Pos => !!p);
      // directly below the parent if it has no children yet, otherwise right after its last child
      x = sibs.length ? Math.max(...sibs.map((s) => s.x)) + SLOT : parent.x;
    } else {
      y = rootYs.length ? rootYs.reduce((a, b) => a + b, 0) / rootYs.length : 0;
      const row = taken.filter((t) => Math.abs(t.y - y) < COLLIDE_Y).map((t) => t.x);
      x = row.length ? Math.max(...row) + SLOT : 0;
    }
    while (!free(x, y)) x += SLOT;
    const p = { x, y };
    out.set(n.id, p);
    taken.push(p);
  }
  return out;
}

// Same shape as layoutMindMap, but positions are filled in incrementally.
export function layoutIncremental(title: string, nodes: CNode[]): Placed[] {
  const fill = placeFresh(title, nodes);
  return layoutMindMap(
    title,
    nodes.map((n) => (fill.has(n.id) ? { ...n, ...fill.get(n.id)! } : n))
  );
}
