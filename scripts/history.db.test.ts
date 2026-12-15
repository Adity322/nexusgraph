// Integration tests for FR-12 (history / undo / soft delete) and the FR-15 placement pass.
// They need a real Postgres with pgvector and the migrations applied, so they only run when
// NG_TEST_DB=1 is set (DATABASE_URL pointing at a throwaway database). `npm test` skips them.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const RUN = process.env.NG_TEST_DB === "1";
const opts = { skip: RUN ? false : "set NG_TEST_DB=1 and DATABASE_URL to run" };

const fakeVec = (label: string) => Array.from({ length: 768 }, (_, i) => ((label.charCodeAt(i % label.length) + i) % 7) / 7);
const deps = { embed: async (t: string) => fakeVec(t) };

type Mods = {
  prisma: typeof import("../src/lib/db").prisma;
  H: typeof import("../src/lib/history");
  P: typeof import("../src/lib/placement");
};
let m: Mods;
const sid = `t${Date.now()}`;
const uid = `u${sid}`;

before(async () => {
  if (!RUN) return;
  m = {
    prisma: (await import("../src/lib/db")).prisma,
    H: await import("../src/lib/history"),
    P: await import("../src/lib/placement"),
  };
  await m.prisma.user.create({ data: { id: uid, name: "T", email: `${uid}@t.io` } });
  await m.prisma.source.create({ data: { id: sid, title: "Test map", rawText: "x", type: "text", status: "DONE", userId: uid } });
});
after(async () => {
  if (!RUN) return;
  await m.prisma.user.delete({ where: { id: uid } }); // cascades to the source, nodes, events
  await m.prisma.$disconnect();
});

const mk = (id: string, label: string, parentId: string | null, extra: object = {}) =>
  m.prisma.node.create({ data: { id: `${sid}-${id}`, label, parentId: parentId && `${sid}-${parentId}`, sourceId: sid, ...extra } });
const get = (id: string) => m.prisma.node.findUniqueOrThrow({ where: { id: `${sid}-${id}` } });
const alive = () => m.prisma.node.findMany({ where: { sourceId: sid, deletedAt: null }, select: { id: true } });

test("placement: positions every node once, then only the new ones (FR-15)", opts, async () => {
  await mk("r", "Root", null);
  await mk("a", "A", "r");
  await mk("b", "B", "r");
  assert.equal(await m.P.persistPlacements(sid), 3);
  const before = await Promise.all(["r", "a", "b"].map(get));
  assert.ok(before.every((n) => n.x != null && n.y != null));

  await mk("c", "C", "r");
  await mk("a1", "A1", "a");
  assert.equal(await m.P.persistPlacements(sid), 2); // only the two new nodes
  const after = await Promise.all(["r", "a", "b"].map(get));
  for (let i = 0; i < 3; i++) assert.deepEqual([after[i].x, after[i].y], [before[i].x, before[i].y]);
  assert.ok((await get("c")).x != null && (await get("a1")).x != null);
  assert.equal(await m.P.persistPlacements(sid), 0); // idempotent
});

test("rename and style are logged with their old values and can be undone, newest first", opts, async () => {
  const a = await get("a");
  await m.H.patchNode(a.id, a, { label: "Alpha" });
  await m.H.patchNode(a.id, { ...a, label: "Alpha" }, { color: "#34d399", icon: "⭐" });
  // a pure position move is not a history entry
  await m.H.patchNode(a.id, { ...a, label: "Alpha" }, { x: 5, y: 6 });

  const h = await m.H.listHistory(sid);
  assert.deepEqual(h.events.map((e) => e.type), ["NODE_STYLED", "NODE_RENAMED"]);
  assert.equal(h.nextUndoId, h.events[0].id);

  // out-of-order undo is refused
  await assert.rejects(() => m.H.undoLatest(sid, h.events[1].id, deps), { status: 409 });

  await m.H.undoLatest(sid, h.events[0].id, deps);
  let n = await get("a");
  assert.equal(n.color, null);
  assert.equal(n.icon, null);
  assert.equal(n.label, "Alpha");

  await m.H.undoLatest(sid, undefined, deps);
  n = await get("a");
  assert.equal(n.label, "A");

  const h2 = await m.H.listHistory(sid);
  assert.ok(h2.events.every((e) => e.undoneAt));
  assert.equal(h2.nextUndoId, null);
  await assert.rejects(() => m.H.undoLatest(sid, undefined, deps), { status: 404 });
});

test("delete is soft, hides the whole subtree, and undo restores it in place (FR-12)", opts, async () => {
  const posBefore = await get("a1");
  const ids = await m.H.softDeleteSubtree(sid, `${sid}-a`, "A");
  assert.deepEqual(ids.sort(), [`${sid}-a`, `${sid}-a1`].sort());
  assert.ok(!(await alive()).some((n) => ids.includes(n.id)));
  assert.equal(await m.prisma.node.count({ where: { sourceId: sid } }), 5); // rows are still there

  const r = await m.H.undoLatest(sid, undefined, deps);
  assert.equal(r.restored, 2);
  assert.ok((await alive()).some((n) => n.id === `${sid}-a1`));
  const posAfter = await get("a1");
  assert.deepEqual([posAfter.x, posAfter.y], [posBefore.x, posBefore.y]); // back where it was
});

test("undoing a merge splits the concept back out and moves its grafted children (FR-12)", opts, async () => {
  const target = await mk("t", "Neural networks", "r", { mentions: 2 });
  const ev = await m.prisma.graphEvent.create({
    data: {
      type: "NODE_MERGED", sourceId: sid,
      payload: { nodeId: target.id, label: "Neural nets", mergedInto: "Neural networks", sim: 0.97, parentId: `${sid}-r`, sourceId: sid },
    },
  });
  const kid = await mk("t1", "Backprop", "t"); // grafted under the target by that merge
  await mk("t2", "Chain rule", "t1");
  await m.prisma.graphEvent.create({
    data: { type: "NODE_CREATED", sourceId: sid, payload: { nodeId: kid.id, label: "Backprop", parentId: target.id, sourceId: sid, viaMerge: ev.id } },
  });
  await m.P.persistPlacements(sid);

  await m.H.undoLatest(sid, ev.id, deps);

  const t = await get("t");
  assert.equal(t.mentions, 1);
  const split = await m.prisma.node.findFirstOrThrow({ where: { sourceId: sid, label: "Neural nets", deletedAt: null } });
  assert.equal(split.parentId, `${sid}-r`);
  assert.equal(split.mentions, 1);
  assert.equal((await get("t1")).parentId, split.id);
  assert.equal((await get("t2")).parentId, kid.id);
  // re-placed under the new concept, not left floating where they were under the old one
  for (const id of ["t1", "t2"]) assert.ok((await get(id)).x != null);
  assert.ok(split.x != null);
  assert.equal((await get("t1")).y, split.y! + 134); // one row below the new concept
  assert.equal((await get("t2")).y, split.y! + 2 * 134);
  const cite = await m.prisma.citation.count({ where: { nodeId: split.id } });
  assert.equal(cite, 1);
});

test("legacy events without undo data are shown but skipped, and undo is blocked mid-extraction", opts, async () => {
  const legacy = await m.prisma.graphEvent.create({
    data: { type: "NODE_STYLED", sourceId: sid, payload: { nodeId: `${sid}-b`, color: "#fb7185", sourceId: sid } }, // no `from`
  });
  const h = await m.H.listHistory(sid);
  const item = h.events.find((e) => e.id === legacy.id)!;
  assert.equal(item.undoable, false);
  assert.notEqual(h.nextUndoId, legacy.id);

  await m.prisma.source.update({ where: { id: sid }, data: { status: "PROCESSING" } });
  await assert.rejects(() => m.H.undoLatest(sid, undefined, deps), { status: 409 });
  await m.prisma.source.update({ where: { id: sid }, data: { status: "DONE" } });
});

test("reset layout re-lays the whole tree out and stores it", opts, async () => {
  await m.prisma.node.update({ where: { id: `${sid}-b` }, data: { x: 9999, y: 9999 } });
  const count = await m.P.relayoutAll(sid);
  assert.ok(count >= 5);
  const b = await get("b");
  assert.notEqual(b.x, 9999);
  assert.ok((await m.prisma.node.count({ where: { sourceId: sid, deletedAt: null, x: null } })) === 0);
});
