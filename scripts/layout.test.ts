import { test } from "node:test";
import assert from "node:assert/strict";
import { layoutIncremental, layoutMindMap, placeFresh, NODE_W, NODE_H, type CNode } from "../src/lib/layout";

const n = (id: string, parentId: string | null, x?: number, y?: number): CNode => ({
  id, label: id, parentId, mentions: 1, x: x ?? null, y: y ?? null,
});

// two boxes overlap if they are closer than a node's size on both axes
const overlaps = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.abs(a.x - b.x) < NODE_W && Math.abs(a.y - b.y) < NODE_H;

function anyOverlap(ps: { id: string; x: number; y: number }[]) {
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (overlaps(ps[i], ps[j])) return [ps[i].id, ps[j].id];
  return null;
}

// FR-15 ---------------------------------------------------------------------

test("first layout (nothing positioned) is the full tidy-tree layout", () => {
  const nodes = [n("r", null), n("a", "r"), n("b", "r")];
  const fill = placeFresh("T", nodes);
  assert.equal(fill.size, 3);
  const full = layoutMindMap("T", nodes);
  for (const p of full) assert.deepEqual(fill.get(p.id), { x: p.x, y: p.y });
});

test("nothing to place when every node already has a position", () => {
  const nodes = [n("r", null, 0, 0), n("a", "r", -300, 134)];
  assert.equal(placeFresh("T", nodes).size, 0);
});

test("existing nodes never move when new ones are grafted on", () => {
  const before = layoutMindMap("T", [n("r", null), n("a", "r"), n("b", "r")]);
  const stored = before.map((p) => n(p.id, p.parentId === "__center__" ? null : p.parentId, p.x, p.y));
  // a new subtree arrives: c under r, c1 under c, a1 under a
  const grown = [...stored, n("c", "r"), n("c1", "c"), n("a1", "a")];
  const after = layoutIncremental("T", grown);
  for (const s of stored) {
    const p = after.find((x) => x.id === s.id)!;
    assert.equal(p.x, s.x, `${s.id} x moved`);
    assert.equal(p.y, s.y, `${s.id} y moved`);
  }
  assert.equal(after.length, 6);
  assert.equal(anyOverlap(after), null);
});

test("a new child is placed one row below its parent", () => {
  const nodes = [n("r", null, 0, 0), n("a", "r", 0, 134), n("a1", "a")];
  const p = placeFresh("T", nodes).get("a1")!;
  assert.equal(p.y, 134 + (NODE_H + 70));
  assert.equal(p.x, 0); // first child sits directly under its parent
});

test("new siblings go to the right of existing ones and never overlap", () => {
  const nodes = [n("r", null, 0, 0), n("a", "r", 0, 134), n("b", "r", 256, 134), n("c", "r"), n("d", "r"), n("e", "r")];
  const fill = placeFresh("T", nodes);
  const xs = ["c", "d", "e"].map((id) => fill.get(id)!.x);
  assert.deepEqual(xs, [512, 768, 1024]);
  const all = [...nodes.filter((x) => x.x != null).map((x) => ({ id: x.id, x: x.x!, y: x.y! })), ...[...fill].map(([id, p]) => ({ id, ...p }))];
  assert.equal(anyOverlap(all), null);
});

test("a new node skips slots occupied by something the user dragged there", () => {
  const nodes = [n("r", null, 0, 0), n("a", "r", 0, 134), n("blocker", "r", 256, 134), n("b", "r")];
  const p = placeFresh("T", nodes).get("b")!;
  assert.equal(overlaps(p, { x: 0, y: 134 }), false);
  assert.equal(overlaps(p, { x: 256, y: 134 }), false);
});

test("a new node under a new parent lands below it", () => {
  const nodes = [n("r", null, 0, 0), n("x", "r"), n("x1", "x")];
  const fill = placeFresh("T", nodes);
  assert.equal(fill.get("x1")!.y, fill.get("x")!.y + (NODE_H + 70));
});

test("a new top-level concept goes beside the existing roots", () => {
  const nodes = [n("r", null, 0, 0), n("r2", null)];
  const p = placeFresh("T", nodes).get("r2")!;
  assert.equal(p.y, 0);
  assert.ok(p.x >= 256);
});

test("layoutIncremental keeps saved positions even for a synthetic multi-root centre", () => {
  const nodes = [n("r", null, 10, 20), n("r2", null, 400, 20), n("k", "r")];
  const out = layoutIncremental("T", nodes);
  assert.deepEqual(out.filter((p) => p.id === "r").map((p) => [p.x, p.y])[0], [10, 20]);
  assert.deepEqual(out.filter((p) => p.id === "r2").map((p) => [p.x, p.y])[0], [400, 20]);
  assert.ok(out.some((p) => p.id === "__center__"));
});
