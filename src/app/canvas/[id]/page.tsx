"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, Controls, MiniMap, Handle, Position,
  useNodesState, useEdgesState, useReactFlow,
  type Node, type Edge, type NodeProps, type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import StatusPill from "@/components/StatusPill";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast from "@/components/Toast";
import { useToast } from "@/lib/useToast";
import { layoutIncremental, NODE_W, NODE_H, type CNode } from "@/lib/layout";

const PALETTE = ["#34d399", "#22d3ee", "#a3e635", "#fbbf24", "#fb7185", "#f472b6"];
const ICONS = ["💡", "📌", "⭐", "🔥", "⚠️", "✅", "❓", "📚", "🔗", "🎯"];
const colorFor = (d: number) => PALETTE[d % PALETTE.length];
const JSON_HEADERS = { "Content-Type": "application/json" };

type ConceptData = {
  label: string; depth: number; mentions: number; isCenter: boolean;
  color?: string | null; icon?: string | null;
  dim?: boolean; match?: boolean;
};
type Api = { id: string; title: string; status: string; createdAt: string; nodes: CNode[] };
type Pending = { kind: "node" | "canvas"; title: string; message: string };
type Hit = { id: string; label: string; sim: number };
type SearchState = { q: string; matches: Hit[]; pathIds: string[] } | null;
type HistoryEvent = {
  id: string; type: string; createdAt: string; undoneAt: string | null; undoable: boolean;
  payload: Record<string, unknown>;
};
type HistoryState = { events: HistoryEvent[]; nextUndoId: string | null };

// one line per logged change, for the History panel
function describeEvent(e: HistoryEvent): string {
  const p = e.payload;
  const q = (v: unknown) => `"${String(v ?? "")}"`;
  switch (e.type) {
    case "NODE_RENAMED":
      return `Renamed ${q(p.from)} to ${q(p.to)}`;
    case "NODE_STYLED": {
      const to = (p.to ?? {}) as Record<string, unknown>;
      const what = "color" in to && "icon" in to ? "color and icon" : "icon" in to ? "icon" : "color";
      return p.label ? `Changed the ${what} of ${q(p.label)}` : `Changed a concept's ${what}`;
    }
    case "NODE_DELETED": {
      const subs = Number(p.removed ?? 1) - 1;
      return `Deleted ${q(p.label)}${subs > 0 ? ` and ${subs} sub-concept${subs === 1 ? "" : "s"}` : ""}`;
    }
    case "NODE_MERGED":
      return `Merged ${q(p.label)} into ${q(p.mergedInto)}`;
    default:
      return e.type;
  }
}

function subtreeIds(nodes: CNode[], rootId: string): string[] {
  const kids = new Map<string, string[]>();
  for (const n of nodes) if (n.parentId) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n.id]);
  const out: string[] = [];
  const stack = [rootId];
  while (stack.length) {
    const cur = stack.pop()!;
    out.push(cur);
    stack.push(...(kids.get(cur) ?? []));
  }
  return out;
}

function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const c = data.color ?? colorFor(data.depth);
  const hot = selected || !!data.match;
  return (
    <div
      className="flex items-center gap-3 rounded-2xl border px-4 py-3 backdrop-blur-xl transition-all duration-300"
      style={{
        width: NODE_W,
        minHeight: NODE_H,
        opacity: data.dim ? 0.2 : 1,
        borderColor: hot ? c : "rgba(255,255,255,0.10)",
        boxShadow: hot ? `0 0 0 1px ${c}, 0 10px 40px -10px ${c}88` : "0 10px 30px -12px rgba(0,0,0,.6)",
        background: data.isCenter ? `linear-gradient(135deg, ${c}33, rgba(255,255,255,0.04))` : "rgba(255,255,255,0.04)",
      }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      {data.icon ? (
        <span className="shrink-0 text-base leading-none">{data.icon}</span>
      ) : (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c, boxShadow: `0 0 12px ${c}` }} />
      )}
      <span className={`flex-1 leading-snug text-slate-100 ${data.isCenter ? "text-[15px] font-semibold" : "text-sm font-medium"}`}>
        {data.label}
      </span>
      {data.mentions > 1 && (
        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: `${c}22`, color: c }}>
          x{data.mentions}
        </span>
      )}
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
    </div>
  );
}

const nodeTypes: NodeTypes = { concept: ConceptNode };

function CanvasInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { fitView } = useReactFlow();

  const [data, setData] = useState<Api | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // FR-12 history panel
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryState>({ events: [], nextUndoId: null });
  const [histRev, setHistRev] = useState(0);
  const [undoing, setUndoing] = useState(false);
  const [missing, setMissing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [doneMsg, setDoneMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<ConceptData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const lastCount = useRef(0);
  // once the person pans or zooms themselves, never move the camera for them again
  const userMoved = useRef(false);
  const prevStatus = useRef<string | null>(null);
  const selRef = useRef<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const { toast, show, hide } = useToast();
  const flash = useCallback((m: string) => show(m, "error"), [show]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [deleting, setDeleting] = useState(false);

  // semantic search
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>(null);
  const [searching, setSearching] = useState(false);
  const searchSeq = useRef(0);

  // a warning handed over from the new-map form (e.g. the source was trimmed to the character limit)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("nexus-notice");
      if (!raw) return;
      const n = JSON.parse(raw) as { id?: string; msg?: string };
      if (n.id === id && n.msg) {
        setNotice(n.msg);
        sessionStorage.removeItem("nexus-notice");
      }
    } catch {
      /* ignore a malformed notice */
    }
  }, [id]);

  useEffect(() => {
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);

  async function enableNotify() {
    const p = await Notification.requestPermission();
    setPerm(p);
  }

  // load once, then poll while the worker is still extracting
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const r = await fetch(`/api/canvases/${id}`, { cache: "no-store" });
        if (r.status === 404) return setMissing(true);
        if (r.status === 401) {
          router.replace("/login");
          return;
        }
        if (!r.ok) throw new Error("bad response");
        const j = (await r.json()) as Api;
        if (stop) return;
        setData(j);
        if (j.status === "PENDING" || j.status === "PROCESSING") timer = setTimeout(tick, 2000);
      } catch {
        if (!stop) timer = setTimeout(tick, 4000);
      }
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [id, router, reloadKey]);

  // FR-15: nodes that already have a stored position stay exactly where they are; only new ones are placed
  const placed = useMemo(() => (data ? layoutIncremental(data.title, data.nodes) : []), [data]);

  // FR-12: the change log (kept fresh after every edit, undo and finished extraction)
  const finished = data?.status === "DONE" || data?.status === "FAILED";
  useEffect(() => {
    if (!finished) return;
    let stop = false;
    fetch(`/api/canvases/${id}/history`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: HistoryState | null) => {
        if (j && !stop) setHistory(j);
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [id, finished, histRev]);
  const bumpHistory = useCallback(() => setHistRev((n) => n + 1), []);

  // completion: banner, fit the map into view, desktop notification if the tab is hidden
  useEffect(() => {
    if (!data) return;
    const was = prevStatus.current;
    prevStatus.current = data.status;
    if ((was === "PENDING" || was === "PROCESSING") && data.status === "DONE") {
      setDoneMsg(`Your map is ready: ${data.nodes.length} concepts extracted`);
      if (!userMoved.current) setTimeout(() => fitView({ duration: 600, padding: 0.25 }), 150);
      if (document.hidden && typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("NexusGraph: map ready", {
          body: `${data.title} - ${data.nodes.length} concepts extracted`,
        });
      }
    }
  }, [data, fitView]);

  // tab title shows progress even from another tab
  useEffect(() => {
    if (!data) return;
    const label = data.status === "DONE" ? "Ready" : data.status === "FAILED" ? "Failed" : "Extracting...";
    document.title = `${label} | ${data.title}`;
  }, [data]);

  // run the semantic search shortly after the user stops typing
  const runSearch = useCallback(
    async (raw: string) => {
      const q = raw.trim();
      if (q.length < 2) {
        searchSeq.current++;
        setSearch(null);
        setSearching(false);
        return;
      }
      const seq = ++searchSeq.current;
      setSearching(true);
      try {
        const r = await fetch(`/api/canvases/${id}/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
        if (!r.ok) throw new Error("search failed");
        const j = (await r.json()) as { matches: Hit[]; pathIds: string[] };
        if (seq !== searchSeq.current) return;
        setSearch({ q, matches: j.matches, pathIds: j.pathIds });
      } catch {
        if (seq === searchSeq.current) show("Search failed. Please try again.", "error");
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    },
    [id, show]
  );

  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 450);
    return () => clearTimeout(t);
  }, [query, runSearch]);

  // build the nodes and edges (layout + search highlighting)
  useEffect(() => {
    const hasSearch = !!search && search.matches.length > 0;
    const pathSet = new Set(search?.pathIds ?? []);
    const matchSet = new Set(search?.matches.map((m) => m.id) ?? []);
    const inPath = (nid: string) =>
      pathSet.has(nid) ||
      (nid === "__center__" && placed.some((p) => p.parentId === "__center__" && pathSet.has(p.id)));

    setNodes(
      placed.map((p) => ({
        id: p.id,
        type: "concept",
        position: { x: p.x, y: p.y },
        selected: p.id === selRef.current,
        data: {
          label: p.label, depth: p.depth, mentions: p.mentions, isCenter: !!p.isCenter,
          color: p.color, icon: p.icon,
          dim: hasSearch && !inPath(p.id),
          match: matchSet.has(p.id),
        },
      }))
    );
    setEdges(
      placed
        .filter((p) => p.parentId)
        .map((p) => {
          const lit = !hasSearch || (inPath(p.id) && inPath(p.parentId!));
          return {
            id: `e-${p.id}`,
            source: p.parentId!,
            target: p.id,
            type: "default",
            style: {
              stroke: p.color ?? colorFor(p.depth),
              strokeOpacity: hasSearch ? (lit ? 0.85 : 0.07) : 0.45,
              strokeWidth: hasSearch && lit ? 2.2 : 1.6,
            },
          };
        })
    );
    if (placed.length !== lastCount.current) {
      lastCount.current = placed.length;
      // only auto-fit while the person has not taken control of the camera
      if (!userMoved.current) {
        const t = setTimeout(() => fitView({ duration: 500, padding: 0.25 }), 80);
        return () => clearTimeout(t);
      }
    }
  }, [placed, search, setNodes, setEdges, fitView]);

  const select = useCallback(
    (nid: string | null) => {
      selRef.current = nid;
      setSelectedId(nid);
      setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === nid })));
    },
    [setNodes]
  );

  // FR-12: revert the most recent change, then reload the canvas from the server
  const undo = useCallback(
    async (eventId?: string) => {
      if (undoing) return;
      setUndoing(true);
      try {
        const r = await fetch(`/api/canvases/${id}/history/undo`, {
          method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ eventId }),
        });
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok) show(j.error ?? "Could not undo that change", "error");
        else {
          show("Change undone");
          setReloadKey((n) => n + 1);
        }
      } catch {
        show("Could not undo that change", "error");
      } finally {
        setUndoing(false);
        bumpHistory();
      }
    },
    [id, undoing, show, bumpHistory]
  );

  // Ctrl/Cmd+Z, unless the person is typing in a field (where it should undo their typing)
  const undoRef = useRef(undo);
  const canUndoRef = useRef(false);
  const canUndo = !!history.nextUndoId && !!finished;
  useEffect(() => {
    undoRef.current = undo;
    canUndoRef.current = canUndo;
  }, [undo, canUndo]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "z" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (!canUndoRef.current) return;
      e.preventDefault();
      undoRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function focusNode(nid: string) {
    select(nid);
    fitView({ nodes: [{ id: nid }], duration: 500, padding: 1.2, maxZoom: 1.1 });
  }

  function clearSearch() {
    searchSeq.current++;
    setQuery("");
    setSearch(null);
    setSearching(false);
  }

  const selected = data?.nodes.find((n) => n.id === selectedId) ?? null;
  const parent = selected?.parentId ? data?.nodes.find((n) => n.id === selected.parentId) : null;
  const children = selected ? (data?.nodes.filter((n) => n.parentId === selected.id) ?? []) : [];

  useEffect(() => {
    setDraft(selected?.label ?? "");
  }, [selected?.id, selected?.label]);

  const updateNode = useCallback(
    async (nid: string, patch: Partial<Pick<CNode, "label" | "color" | "icon">>) => {
      setData((d) => d && { ...d, nodes: d.nodes.map((n) => (n.id === nid ? { ...n, ...patch } : n)) });
      const r = await fetch(`/api/nodes/${nid}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(patch) });
      if (!r.ok) flash("Could not save that change");
      else bumpHistory();
    },
    [flash, bumpHistory]
  );

  function commitLabel() {
    if (!selected) return;
    const v = draft.trim();
    if (!v) return setDraft(selected.label);
    if (v !== selected.label) updateNode(selected.id, { label: v });
  }

  const savePosition = useCallback(
    async (nid: string, pos: { x: number; y: number }) => {
      if (nid === "__center__") return; // the synthetic title node is not stored
      setData((d) => d && { ...d, nodes: d.nodes.map((n) => (n.id === nid ? { ...n, x: pos.x, y: pos.y } : n)) });
      const r = await fetch(`/api/nodes/${nid}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(pos) });
      if (!r.ok) flash("Could not save the position");
    },
    [flash]
  );

  function askDeleteNode() {
    if (!selected || !data) return;
    const subs = subtreeIds(data.nodes, selected.id).length - 1;
    setPending({
      kind: "node",
      title: `Delete "${selected.label}"?`,
      message:
        subs > 0
          ? `This also removes its ${subs} sub-concept${subs === 1 ? "" : "s"}. You can bring them back from History.`
          : "This concept will be removed from the map. You can bring it back from History.",
    });
  }

  function askDeleteCanvas() {
    setPending({
      kind: "canvas",
      title: `Delete "${data?.title ?? "this canvas"}"?`,
      message: `The whole map and its ${data?.nodes.length ?? 0} concepts will be permanently deleted. This cannot be undone.`,
    });
  }

  async function confirmDelete() {
    const p = pending;
    if (!p) return;
    setDeleting(true);
    try {
      if (p.kind === "node") {
        if (!selected || !data) throw new Error("nothing selected");
        const gone = subtreeIds(data.nodes, selected.id);
        const label = selected.label;
        const r = await fetch(`/api/nodes/${selected.id}`, { method: "DELETE" });
        if (!r.ok) throw new Error("delete failed");
        const set = new Set(gone);
        select(null);
        setData((d) => d && { ...d, nodes: d.nodes.filter((n) => !set.has(n.id)) });
        show(
          gone.length > 1 ? `Deleted "${label}" and ${gone.length - 1} sub-concepts` : `Deleted "${label}"`,
          "success",
          { label: "Undo", onClick: () => undo() }
        );
        bumpHistory();
      } else {
        const r = await fetch(`/api/canvases/${id}`, { method: "DELETE" });
        if (!r.ok) throw new Error("delete failed");
        sessionStorage.setItem("nexus-toast", `Deleted canvas "${data?.title ?? ""}"`);
        router.push("/dashboard");
      }
      setPending(null);
    } catch {
      show("Could not delete. Please try again.", "error");
      setPending(null);
    } finally {
      setDeleting(false);
    }
  }

  async function resetLayout() {
    const r = await fetch(`/api/canvases/${id}/layout`, { method: "DELETE" });
    if (!r.ok) return flash("Could not reset the layout");
    // the server laid the whole tree out again and stored it; load those positions
    setReloadKey((n) => n + 1);
    userMoved.current = false;
    setTimeout(() => fitView({ duration: 500, padding: 0.25 }), 400);
  }

  if (missing) {
    return (
      <div className="grid min-h-screen place-items-center text-center">
        <div>
          <p className="text-lg font-medium text-white">Canvas not found</p>
          <Link href="/dashboard" className="mt-3 inline-block text-sm text-violet-300 hover:text-violet-200">Back to canvases</Link>
        </div>
      </div>
    );
  }

  const working = data && (data.status === "PENDING" || data.status === "PROCESSING");
  const canSearch = !!data && data.nodes.length > 0;

  return (
    <div className="fixed inset-0 bg-[#06090a]">
      <header className="absolute inset-x-0 top-0 z-20 flex h-16 items-center gap-4 border-b border-white/10 bg-[#06090a]/70 px-5 backdrop-blur-xl">
        <Link href="/dashboard" className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5">
          Back
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-white">{data?.title ?? "Loading..."}</h1>
          <p className="text-xs text-slate-400">{data ? `${data.nodes.length} concepts` : ""}</p>
        </div>
        <StatusPill status={data?.status} />
        {working && perm === "default" && (
          <button
            onClick={enableNotify}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
          >
            Notify me when ready
          </button>
        )}

        {canSearch && (
          <div className="relative ml-2 hidden w-72 md:block lg:w-96">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") clearSearch();
              }}
              placeholder="Search by meaning, e.g. protecting passwords"
              className="w-full rounded-xl border border-white/10 bg-white/[0.05] py-2 pl-3.5 pr-9 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400/60"
            />
            {query && (
              <button
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                x
              </button>
            )}

            {query.trim().length >= 2 && (searching || search) && (
              <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-white/10 bg-[#0a100e]/95 shadow-2xl backdrop-blur-xl">
                {searching && !search ? (
                  <p className="px-3.5 py-3 text-sm text-slate-400">Searching...</p>
                ) : search && search.matches.length === 0 ? (
                  <p className="px-3.5 py-3 text-sm text-slate-400">No concepts to search yet.</p>
                ) : (
                  <ul className="max-h-72 overflow-y-auto py-1">
                    {search?.matches.map((m, i) => (
                      <li key={m.id}>
                        <button
                          onClick={() => focusNode(m.id)}
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-sm text-slate-200 hover:bg-white/5"
                        >
                          <span className="truncate">{m.label}</span>
                          {i === 0 && (
                            <span className="shrink-0 rounded-full bg-violet-400/15 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                              Best match
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => undo()}
            disabled={!history.nextUndoId || !finished || undoing}
            title="Undo the last change (Ctrl/Cmd+Z)"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Undo
          </button>
          <button
            onClick={() => setHistoryOpen((o) => !o)}
            aria-pressed={historyOpen}
            className={`rounded-lg border px-3 py-1.5 text-sm hover:bg-white/5 ${
              historyOpen ? "border-emerald-400/50 text-emerald-200" : "border-white/10 text-slate-300"
            }`}
          >
            History
          </button>
          <button
            onClick={resetLayout}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5"
          >
            Reset layout
          </button>
          <button
            onClick={askDeleteCanvas}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-400 hover:bg-white/5 hover:text-rose-300"
          >
            Delete
          </button>
        </div>
      </header>

      <div className="absolute inset-x-0 bottom-0 top-16">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          minZoom={0.15}
          maxZoom={1.6}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          nodesConnectable={false}
          deleteKeyCode={null}
          panOnDrag
          panOnScroll
          zoomOnScroll={false}
          onNodeClick={(_, n) => select(n.id)}
          onNodeDoubleClick={(_, n) => {
            select(n.id);
            setTimeout(() => {
              nameRef.current?.focus();
              nameRef.current?.select();
            }, 60);
          }}
          onMoveStart={(e) => {
            if (e) userMoved.current = true;
          }}
          onNodeDragStop={(_, n) => savePosition(n.id, n.position)}
          onPaneClick={() => select(null)}
          className="dark !bg-transparent"
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.3} color="rgba(255,255,255,0.09)" />
          <Controls showInteractive={false} position="bottom-left" />
          <MiniMap
            pannable
            zoomable
            position="bottom-right"
            nodeColor={(n) => {
              const d = n.data as ConceptData;
              return d.color ?? colorFor(d.depth);
            }}
            maskColor="rgba(6,9,10,0.75)"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
          />
        </ReactFlow>
      </div>

      {working && nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 top-16 z-10 grid place-items-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-pulse rounded-full" style={{ background: "linear-gradient(135deg,#10b981,#22d3ee)" }} />
            <p className="mt-4 text-sm text-slate-300">Extracting concepts...</p>
            <p className="mt-1 text-xs text-slate-500">Nodes will appear here as they are found.</p>
          </div>
        </div>
      )}

      {data?.status === "FAILED" && (
        <div className="absolute left-1/2 top-20 z-20 -translate-x-1/2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-300">
          Extraction failed. Delete this canvas and try again in a minute.
        </div>
      )}

      {doneMsg && (
        <div className="absolute left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200 shadow-2xl backdrop-blur-xl">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>{doneMsg}</span>
          <button onClick={() => setDoneMsg("")} className="ml-2 text-xs opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div role="alert" className="absolute left-1/2 top-36 z-30 flex max-w-[92vw] -translate-x-1/2 items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-sm text-amber-100 shadow-2xl backdrop-blur-xl">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-400" />
          <span>{notice}</span>
          <button onClick={() => setNotice("")} className="ml-2 shrink-0 text-xs opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {data?.status === "DONE" && data.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 top-16 z-10 grid place-items-center text-center">
          <div>
            <p className="font-medium text-white">No concepts to show</p>
            <p className="mt-1 text-xs text-slate-500">Nothing was extracted, or every concept was deleted.</p>
          </div>
        </div>
      )}

      {historyOpen && (
        <aside
          aria-label="History"
          className="absolute left-4 top-20 z-20 flex max-h-[calc(100vh-7rem)] w-80 flex-col rounded-2xl border border-white/10 bg-[#0a100e]/90 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex items-center justify-between px-4 pt-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">History</p>
            <button onClick={() => setHistoryOpen(false)} className="px-1 text-slate-400 hover:text-white">x</button>
          </div>
          <p className="px-4 pt-1 text-xs text-slate-500">Changes are undone newest first. Deleted concepts can be restored.</p>
          <ul className="mt-3 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
            {history.events.length === 0 && (
              <li className="px-2 py-3 text-sm text-slate-400">
                {finished ? "No changes yet." : "History appears once extraction finishes."}
              </li>
            )}
            {history.events.map((e) => {
              const next = e.id === history.nextUndoId;
              return (
                <li
                  key={e.id}
                  className={`rounded-lg px-2.5 py-2 ${next ? "bg-white/[0.06]" : ""} ${e.undoneAt ? "opacity-50" : ""}`}
                >
                  <p className={`text-sm text-slate-200 ${e.undoneAt ? "line-through" : ""}`}>{describeEvent(e)}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      {new Date(e.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      {e.undoneAt ? " - undone" : ""}
                    </span>
                    {next && (
                      <button
                        onClick={() => undo(e.id)}
                        disabled={undoing}
                        className="rounded-md border border-emerald-400/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-400/10 disabled:opacity-50"
                      >
                        Undo
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>
      )}

      {selected && (
        <aside className="absolute right-4 top-20 z-20 max-h-[calc(100vh-7rem)] w-72 overflow-y-auto rounded-2xl border border-white/10 bg-[#0a100e]/85 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Concept</p>
            <button onClick={() => select(null)} className="px-1 text-slate-400 hover:text-white">x</button>
          </div>

          <label className="mt-3 block text-xs text-slate-400">Name</label>
          <div className="mt-1.5 flex gap-2">
            <input
              ref={nameRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitLabel();
                if (e.key === "Escape") setDraft(selected.label);
              }}
              maxLength={80}
              placeholder="Concept name"
              className="min-w-0 flex-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 text-sm text-white outline-none focus:border-violet-400/60"
            />
            <button
              onClick={commitLabel}
              disabled={!draft.trim() || draft.trim() === selected.label}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
              style={{ background: "linear-gradient(135deg,#10b981,#14b8a6)" }}
            >
              Save
            </button>
          </div>

          <p className="mt-2 px-1 text-xs text-slate-400">{parent ? `Under ${parent.label}` : "Top-level concept"}</p>
          <div className="mt-3 flex flex-wrap gap-2 px-1 text-xs">
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-slate-300">Mentioned {selected.mentions}x</span>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-slate-300">{children.length} sub-concepts</span>
          </div>

          <p className="mt-4 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Color</p>
          <div className="mt-2 flex flex-wrap gap-2 px-1">
            <button
              onClick={() => updateNode(selected.id, { color: null })}
              title="Automatic"
              className="h-6 w-6 rounded-full border text-[10px] text-slate-300"
              style={{ borderColor: !selected.color ? "#fff" : "rgba(255,255,255,0.2)" }}
            >
              A
            </button>
            {PALETTE.map((c) => (
              <button
                key={c}
                onClick={() => updateNode(selected.id, { color: c })}
                className="h-6 w-6 rounded-full border-2"
                style={{ background: c, borderColor: selected.color === c ? "#fff" : "transparent" }}
              />
            ))}
          </div>

          <p className="mt-4 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Icon</p>
          <div className="mt-2 flex flex-wrap gap-1.5 px-1">
            <button
              onClick={() => updateNode(selected.id, { icon: null })}
              title="No icon"
              className="h-7 w-7 rounded-lg border text-xs text-slate-300"
              style={{ borderColor: !selected.icon ? "#fff" : "rgba(255,255,255,0.2)" }}
            >
              -
            </button>
            {ICONS.map((ic) => (
              <button
                key={ic}
                onClick={() => updateNode(selected.id, { icon: ic })}
                className="h-7 w-7 rounded-lg border text-sm"
                style={{ borderColor: selected.icon === ic ? "#fff" : "rgba(255,255,255,0.2)" }}
              >
                {ic}
              </button>
            ))}
          </div>

          {children.length > 0 && (
            <>
              <p className="mt-4 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">Sub-concepts</p>
              <ul className="mt-1 space-y-0.5">
                {children.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => select(c.id)}
                      className="w-full rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-300 hover:bg-white/5"
                    >
                      {c.label}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <button
            onClick={askDeleteNode}
            className="mt-5 w-full rounded-lg border border-rose-400/30 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10"
          >
            Delete concept
          </button>
        </aside>
      )}

      <Toast toast={toast} onClose={hide} />
      <ConfirmDialog
        open={!!pending}
        title={pending?.title ?? ""}
        message={pending?.message ?? ""}
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

export default function CanvasPage() {
  return (
    // useParams() is only known at request time, so Next needs a Suspense boundary above it
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-slate-400">Loading canvas...</div>}>
      <ReactFlowProvider>
        <CanvasInner />
      </ReactFlowProvider>
    </Suspense>
  );
}