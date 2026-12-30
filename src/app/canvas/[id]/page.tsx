"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Icon from "@/components/Icon";
import ThemeButton from "@/components/ThemeButton";
import "./canvas.css";
import StatusPill from "@/components/StatusPill";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast from "@/components/Toast";
import { useToast } from "@/lib/useToast";
import { layoutIncremental, NODE_W, NODE_H, type CNode } from "@/lib/layout";

const PALETTE = ["#34d399", "#22d3ee", "#a3e635", "#fbbf24", "#fb7185", "#f472b6"];
const ICONS = ["💡", "📌", "⭐", "🔥", "⚠️", "✅", "❓", "📚", "🔗", "🎯"];
const narrowScreen = "(max-width: 720px)";
function watchScreen(update: () => void) {
  const mq = window.matchMedia(narrowScreen);
  mq.addEventListener("change", update);
  return () => mq.removeEventListener("change", update);
}
function isNarrow() {
  return window.matchMedia(narrowScreen).matches;
}
function serverScreen() {
  return false;
}
const JSON_HEADERS = { "Content-Type": "application/json" };

type ConceptData = {
  label: string;
  depth: number;
  mentions: number;
  isCenter: boolean;
  color?: string | null;
  icon?: string | null;
  dim?: boolean;
  match?: boolean;
};
type Api = { id: string; title: string; status: string; createdAt: string; nodes: CNode[] };
type Pending = { kind: "node" | "canvas"; title: string; message: string };
type Hit = { id: string; label: string; sim: number };
type SearchState = { q: string; matches: Hit[]; pathIds: string[] } | null;
type HistoryEvent = {
  id: string;
  type: string;
  createdAt: string;
  undoneAt: string | null;
  undoable: boolean;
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
  return (
    <div
      className="concept"
      data-root={data.isCenter}
      data-active={selected || data.match}
      style={{ width: NODE_W, minHeight: NODE_H, opacity: data.dim && !selected ? 0.35 : 1 }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      {data.icon && <span>{data.icon}</span>}
      {data.color && (
        <span className="size-3 shrink-0 rounded-full border border-current" style={{ background: data.color }} />
      )}
      <span className="min-w-0 flex-1 wrap-anywhere">{data.label}</span>
      {data.mentions > 1 && <span className="text-xs">×{data.mentions}</span>}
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
  const [draft, setDraft] = useState<string | null>(null);
  const mobile = useSyncExternalStore(watchScreen, isNarrow, serverScreen);
  const [mode, setMode] = useState<"map" | "outline" | null>(null);
  const outline = mode ? mode === "outline" : mobile;
  const [focusId, setFocusId] = useState<string | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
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

  // Read transient browser state after hydration, before showing the loaded map.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
      try {
        const raw = sessionStorage.getItem("nexus-notice");
        if (!raw) return;
        const n = JSON.parse(raw) as { id?: string; msg?: string };
        if (n.id === id && n.msg) {
          setNotice(n.msg);
          sessionStorage.removeItem("nexus-notice");
        }
      } catch {
        /* Storage can be disabled. */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [id]);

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
  const all = useMemo(() => (data ? layoutIncremental(data.title, data.nodes) : []), [data]);
  const focused = all.find((n) => n.id === focusId);
  const placed = useMemo(() => {
    if (!focused) return all;
    const members = new Set(subtreeIds(all, focused.id));
    return all
      .filter((n) => members.has(n.id))
      .map((n) => (n.id === focused.id ? { ...n, parentId: null, isCenter: true } : n));
  }, [all, focused]);

  const hasNodes = all.length > 0;
  // Reframe only on view changes. Dragging, editing, or polling preserves the camera.
  useEffect(() => {
    const el = stage.current;
    if (!el || outline) return;
    let timer: ReturnType<typeof setTimeout>;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const target = selRef.current;
        const single = !focusId && target;
        fitView({ nodes: single ? [{ id: single }] : undefined, padding: "5%", maxZoom: 1.1, duration: 220 });
      }, 80);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [outline, focusId, fitView, hasNodes]);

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
      if (!userMoved.current) setTimeout(() => fitView({ duration: 600, padding: "5%" }), 150);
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
        if (seq === searchSeq.current) {
          setResultsOpen(false);
          setSearch(null);
          setQuery("");
          show("Search failed. Please try again.", "error");
        }
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    },
    [id, show],
  );

  useEffect(() => {
    const t = setTimeout(() => runSearch(query), 450);
    return () => clearTimeout(t);
  }, [query, runSearch]);

  // build the nodes and edges (layout + search highlighting)
  useEffect(() => {
    const hasSearch = !!search && search.matches.length > 0;
    const pathSet = new Set(search?.pathIds ?? []);
    if (!hasSearch && selectedId) {
      const parents = new Map(placed.map((n) => [n.id, n.parentId]));
      let current: string | null | undefined = selectedId;
      while (current && !pathSet.has(current)) {
        pathSet.add(current);
        current = parents.get(current);
      }
    }
    const matchSet = new Set(search?.matches.map((m) => m.id) ?? []);
    if (placed.some((p) => p.parentId === "__center__" && pathSet.has(p.id))) pathSet.add("__center__");
    const inPath = (nid: string) => pathSet.has(nid);

    setNodes(
      placed.map((p) => ({
        id: p.id,
        type: "concept",
        draggable: p.id !== "__center__",
        ariaLabel: p.label,
        position: { x: p.x, y: p.y },
        selected: p.id === selRef.current,
        data: {
          label: p.label,
          depth: p.depth,
          mentions: p.mentions,
          isCenter: !!p.isCenter,
          color: p.color,
          icon: p.icon,
          dim: hasSearch && !inPath(p.id),
          match: matchSet.has(p.id),
        },
      })),
    );
    setEdges(
      placed
        .filter((p) => p.parentId)
        .map((p) => {
          const lit = inPath(p.id) && inPath(p.parentId!);
          return {
            id: `e-${p.id}`,
            source: p.parentId!,
            target: p.id,
            type: "default",
            style: {
              stroke: lit ? "var(--brand)" : (p.color ?? "var(--wire)"),
              strokeOpacity: hasSearch && !lit ? 0.15 : 1,
              strokeWidth: lit ? 2.4 : 1.4,
            },
          };
        }),
    );
    if (placed.length !== lastCount.current) {
      lastCount.current = placed.length;
      // only auto-fit while the person has not taken control of the camera
      if (!userMoved.current) {
        const t = setTimeout(() => fitView({ duration: 500, padding: "5%", maxZoom: 1.1 }), 80);
        return () => clearTimeout(t);
      }
    }
  }, [placed, search, selectedId, setNodes, setEdges, fitView]);

  const select = useCallback(
    (nid: string | null) => {
      selRef.current = nid;
      setSelectedId(nid);
      setDraft(null);
      setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === nid })));
    },
    [setNodes],
  );

  // FR-12: revert the most recent change, then reload the canvas from the server
  const undo = useCallback(
    async (eventId?: string) => {
      if (undoing) return;
      setUndoing(true);
      try {
        const r = await fetch(`/api/canvases/${id}/history/undo`, {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ eventId }),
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
    [id, undoing, show, bumpHistory],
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

  function pick(nid: string) {
    if (nid === "__center__") return;
    setHistoryOpen(false);
    setResultsOpen(false);
    select(nid);
  }

  function focusNode(nid: string) {
    if (focused && !placed.some((n) => n.id === nid)) setFocusId(null);
    pick(nid);
    searchInput.current?.blur();
    if (!outline)
      setTimeout(() => fitView({ nodes: [{ id: nid }], duration: 240, padding: "5%", maxZoom: 1.1 }), 120);
  }

  useEffect(() => {
    const keyHandler = (e: KeyboardEvent) => {
      if (pending) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && searchInput.current) {
        e.preventDefault();
        searchInput.current.focus();
      }
      if (e.key === "Escape" && e.target !== searchInput.current) {
        if (menu.current?.open) menu.current.open = false;
        else if (historyOpen) setHistoryOpen(false);
        else select(null);
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, [historyOpen, pending, select]);

  function clearSearch() {
    searchSeq.current++;
    setResultsOpen(false);
    setQuery("");
    setSearch(null);
    setSearching(false);
  }

  const selected = data?.nodes.find((n) => n.id === selectedId) ?? null;
  const parent = selected?.parentId ? data?.nodes.find((n) => n.id === selected.parentId) : null;
  const children = selected ? (data?.nodes.filter((n) => n.parentId === selected.id) ?? []) : [];

  const updateNode = useCallback(
    async (nid: string, patch: Partial<Pick<CNode, "label" | "color" | "icon">>) => {
      setData((d) => d && { ...d, nodes: d.nodes.map((n) => (n.id === nid ? { ...n, ...patch } : n)) });
      const r = await fetch(`/api/nodes/${nid}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(patch),
      }).catch(() => null);
      if (!r?.ok) {
        flash("Could not save that change");
        setReloadKey((k) => k + 1);
      } else bumpHistory();
    },
    [flash, bumpHistory],
  );

  function commitLabel() {
    if (!selected) return;
    const v = (draft ?? selected.label).trim();
    if (!v) return setDraft(selected.label);
    setDraft(null);
    if (v !== selected.label) updateNode(selected.id, { label: v });
  }

  const savePosition = useCallback(
    async (nid: string, pos: { x: number; y: number }) => {
      if (nid === "__center__") return; // the synthetic title node is not stored
      setData((d) => d && { ...d, nodes: d.nodes.map((n) => (n.id === nid ? { ...n, x: pos.x, y: pos.y } : n)) });
      const r = await fetch(`/api/nodes/${nid}`, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify(pos),
      }).catch(() => null);
      if (!r?.ok) flash("Could not save the position");
    },
    [flash],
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
        if (focusId && set.has(focusId)) setFocusId(null);
        setData((d) => d && { ...d, nodes: d.nodes.filter((n) => !set.has(n.id)) });
        show(
          gone.length > 1 ? `Deleted "${label}" and ${gone.length - 1} sub-concepts` : `Deleted "${label}"`,
          "success",
          { label: "Undo", onClick: () => undo() },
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
    setTimeout(() => fitView({ duration: 500, padding: "5%" }), 400);
  }

  if (missing) {
    return (
      <div className="m-auto p-6 text-center">
        <p>Map not found</p>
        <Link href="/dashboard" className="mt-3 inline-block text-sm text-brand">
          Back to maps
        </Link>
      </div>
    );
  }

  const working = data?.status === "PENDING" || data?.status === "PROCESSING";
  const canSearch = !!data?.nodes.length;
  const panel = historyOpen || !!selected;
  const focusTarget = selected && (children.length ? selected.id : parent?.id);
  const label = draft ?? selected?.label ?? "";
  return (
    <div className="workspace">
      <header className="map-toolbar">
        <Link className="icon-button" aria-label="Back to maps" title="Back to maps" href="/dashboard">
          <Icon name="left" size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold tracking-tight" title={data?.title}>
            {data?.title ?? "Loading map…"}
          </h1>
          {data && (
            <p className="truncate text-xs text-subtle">
              {data.nodes.length} {data.nodes.length === 1 ? "concept" : "concepts"}
            </p>
          )}
        </div>
        <div className="hidden lg:block">
          <StatusPill status={data?.status} />
        </div>
        {canSearch && (
          <div
            className="map-search"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setResultsOpen(false);
            }}
          >
            <div className="find-field">
              <Icon name="search" />
              <input
                ref={searchInput}
                aria-label="Search by meaning"
                value={query}
                onFocus={() => setResultsOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setResultsOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    clearSearch();
                  }
                  if (e.key === "Enter" && search?.q === query.trim() && search.matches[0])
                    focusNode(search.matches[0].id);
                }}
                placeholder="Search by meaning"
              />
              {query && (
                <button className="p-1" onClick={clearSearch} aria-label="Clear search">
                  <Icon name="close" />
                </button>
              )}
            </div>
            {resultsOpen && query.trim().length >= 2 && (
              <div className="result-list">
                {search?.q !== query.trim() || searching ? (
                  <p>Searching…</p>
                ) : search.matches.length === 0 ? (
                  <p>No matching concepts</p>
                ) : (
                  search.matches.map((m) => (
                    <button key={m.id} onMouseDown={(e) => e.preventDefault()} onClick={() => focusNode(m.id)}>
                      <Icon name="branch" />
                      {m.label}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-0.5">
          <button
            className="icon-button"
            disabled={!canUndo || undoing}
            onClick={() => undo()}
            aria-label="Undo"
            title="Undo (⌘/Ctrl Z)"
          >
            <Icon name="undo" size={19} />
          </button>
          <button
            className="icon-button"
            aria-pressed={historyOpen}
            aria-label="History"
            title="History"
            onClick={() => {
              select(null);
              setHistoryOpen(!historyOpen);
            }}
          >
            <Icon name="history" size={19} />
          </button>
          <div className="hidden md:block">
            <ThemeButton />
          </div>
          <details
            ref={menu}
            className="relative"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
            }}
          >
            <summary className="icon-button list-none [&::-webkit-details-marker]:hidden" aria-label="Map actions">
              <Icon name="more" size={20} />
            </summary>
            <div
              className="result-list right-0 w-48!"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (menu.current) menu.current.open = false;
              }}
            >
              <button disabled={!data} onClick={resetLayout}>
                Reset layout
              </button>
              <button disabled={!data} className="text-danger" onClick={askDeleteCanvas}>
                Delete map
              </button>
            </div>
          </details>
        </div>
      </header>
      {working && (
        <div role="status" className="map-banner">
          {data.status === "PENDING" ? "Queued for extraction" : "Extracting concepts…"}
          {perm === "default" && (
            <button className="underline" onClick={enableNotify}>
              Notify me when ready
            </button>
          )}
        </div>
      )}
      {data?.status === "FAILED" && (
        <p role="alert" className="map-banner text-danger">
          Extraction failed. You can keep this map and upload the source again.
        </p>
      )}
      {doneMsg && (
        <div className="map-banner" role="status">
          {doneMsg}
          <button className="underline" onClick={() => setDoneMsg("")}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="map-banner text-caution" role="alert">
          {notice}
          <button className="underline" onClick={() => setNotice("")}>
            Dismiss
          </button>
        </div>
      )}

      <main className="map-body">
        <div className="map-stage">
          {canSearch && (
            <div className="map-tools">
              <div className="flex rounded-lg border border-rule bg-panel p-0.5 text-sm">
                <button aria-pressed={!outline} onClick={() => setMode("map")}>
                  <Icon name="branch" />
                  Map
                </button>
                <button aria-pressed={outline} onClick={() => setMode("outline")}>
                  <Icon name="list" />
                  Outline
                </button>
              </div>
              {focused && (
                <button className="secondary" onClick={() => setFocusId(null)}>
                  Show all
                </button>
              )}
            </div>
          )}
          {!canSearch ? (
            <div className="dot-paper grid min-h-0 flex-1 place-items-center p-5 text-center text-sm text-subtle">
              {!data ? "Opening map…" : working ? "Your concepts will appear here." : "No concepts to show."}
            </div>
          ) : outline ? (
            <div className="min-h-0 flex-1 overflow-auto p-3" aria-label="Concept outline">
              {placed.map((n) => {
                const match = search?.matches.some((m) => m.id === n.id);
                return (
                  <button
                    key={n.id}
                    disabled={n.id === "__center__"}
                    aria-pressed={n.id === selectedId}
                    onClick={() => pick(n.id)}
                    style={{ paddingLeft: 12 + 16 * Math.min(6, n.depth - (focused?.depth ?? 0)) }}
                    className={`outline-row ${match ? "text-brand font-semibold" : ""}`}
                  >
                    {n.icon || <Icon name={n.isCenter ? "book" : "branch"} size={15} />}
                    <span className="min-w-0 wrap-anywhere">{n.label}</span>
                    {n.mentions > 1 && <span className="ml-auto text-xs text-subtle">×{n.mentions}</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="min-h-0 flex-1" ref={stage}>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                nodeTypes={nodeTypes}
                minZoom={0.15}
                maxZoom={1.6}
                fitView
                fitViewOptions={{ padding: "5%", maxZoom: 1.1 }}
                nodesConnectable={false}
                deleteKeyCode={null}
                panOnDrag
                panOnScroll
                zoomOnScroll={false}
                onNodeClick={(_, n) => pick(n.id)}
                onNodeDoubleClick={(_, n) => {
                  pick(n.id);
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
              >
                <Background variant={BackgroundVariant.Dots} gap={22} size={1.15} color="var(--dot)" />
                <Controls showInteractive={false} position="bottom-left" />
                {!mobile && nodes.length > 16 && (
                  <MiniMap
                    pannable
                    zoomable
                    position="bottom-right"
                    nodeColor={(n) => (n.data as ConceptData).color ?? "var(--brand)"}
                    maskColor="color-mix(in srgb,var(--paper) 75%, transparent)"
                    style={{ background: "var(--panel)", border: "1px solid var(--rule)", borderRadius: 8 }}
                  />
                )}
              </ReactFlow>
            </div>
          )}
        </div>
        {panel && (
          <aside
            className="map-inspector"
            aria-label={historyOpen ? "History" : "Concept details"}
            key={historyOpen ? "history" : selectedId}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-medium text-subtle">{historyOpen ? "History" : "Concept details"}</h2>
              <button
                className="icon-button"
                aria-label="Close panel"
                onClick={() => {
                  setHistoryOpen(false);
                  select(null);
                }}
              >
                <Icon name="close" />
              </button>
            </div>
            {historyOpen ? (
              <>
                <p className="mb-4 text-sm text-subtle">Undo changes starting with the latest edit.</p>
                <ul className="divide-y divide-rule">
                  {!history.events.length && (
                    <li className="py-4 text-sm text-subtle">
                      {finished ? "No edits yet." : "History appears after extraction."}
                    </li>
                  )}
                  {history.events.map((e) => (
                    <li key={e.id} className="py-4 text-sm">
                      <p className={e.undoneAt ? "text-subtle line-through" : ""}>{describeEvent(e)}</p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-subtle">
                        {new Date(e.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {e.undoneAt && " · Undone"}
                        {history.nextUndoId === e.id && (
                          <button
                            className="font-medium text-brand"
                            disabled={undoing || !finished}
                            onClick={() => undo(e.id)}
                          >
                            Undo
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              selected && (
                <>
                  <h3 className="font-display text-3xl leading-tight tracking-tight">{selected.label}</h3>
                  <p className="mt-2 text-sm text-subtle">
                    {selected.mentions} {selected.mentions === 1 ? "mention" : "mentions"} · {children.length}{" "}
                    {children.length === 1 ? "child" : "children"}
                  </p>
                  {focusTarget && focusTarget !== focused?.id && focusTarget !== all[0]?.id && (
                    <button
                      className="secondary mt-5"
                      onClick={() => {
                        clearSearch();
                        setFocusId(focusTarget);
                      }}
                    >
                      <Icon name="focus" />
                      Focus branch
                    </button>
                  )}
                  {parent && (
                    <div className="mt-5">
                      <p className="mb-1 text-xs text-subtle">Parent</p>
                      <button
                        className="inline-flex items-center gap-2 py-1 text-left text-sm font-medium text-brand"
                        onClick={() => focusNode(parent.id)}
                      >
                        {parent.label}
                        <Icon name="upRight" />
                      </button>
                    </div>
                  )}
                  {children.length > 0 && (
                    <div className="mt-5">
                      <h4 className="mb-1 text-xs text-subtle">Sub-concepts</h4>
                      {children.map((c) => (
                        <button
                          className="flex w-full items-center gap-2 border-b border-rule py-2.5 text-left text-sm hover:text-brand"
                          key={c.id}
                          onClick={() => focusNode(c.id)}
                        >
                          <Icon name="branch" size={15} />
                          {c.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <label
                    htmlFor="concept-name"
                    className="mt-6 block border-t border-rule pt-5 text-xs text-subtle"
                  >
                    Rename concept
                  </label>
                  <form
                    className="mt-2 flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitLabel();
                    }}
                  >
                    <input
                      id="concept-name"
                      ref={nameRef}
                      value={label}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.stopPropagation();
                          setDraft(null);
                        }
                      }}
                      maxLength={80}
                      className="min-w-0 flex-1 rounded-md border border-rule bg-paper px-3 py-2 text-sm"
                    />
                    <button className="primary" disabled={!label.trim() || label.trim() === selected.label}>
                      Save
                    </button>
                  </form>
                  <details className="my-5 border-y border-rule py-4 text-sm">
                    <summary>Color and icon</summary>
                    <div className="my-3 flex flex-wrap gap-2">
                      {[null, ...PALETTE].map((c) => (
                        <button
                          key={c ?? "auto"}
                          aria-label={c ?? "Automatic color"}
                          aria-pressed={c === (selected.color ?? null)}
                          onClick={() => updateNode(selected.id, { color: c })}
                          className="size-7 rounded-full border border-rule aria-pressed:ring-2 aria-pressed:ring-ink"
                          style={{ background: c ?? "var(--paper)" }}
                        >
                          {!c && "A"}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {[null, ...ICONS].map((icon) => (
                        <button
                          key={icon ?? "none"}
                          aria-label={icon ?? "No icon"}
                          aria-pressed={icon === (selected.icon ?? null)}
                          onClick={() => updateNode(selected.id, { icon })}
                          className="size-8 rounded-md border border-rule aria-pressed:bg-tint"
                        >
                          {icon ?? "–"}
                        </button>
                      ))}
                    </div>
                  </details>
                  <button className="text-sm text-danger" onClick={askDeleteNode}>
                    Delete concept
                  </button>
                </>
              )
            )}
          </aside>
        )}
      </main>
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
    <Suspense
      fallback={<div className="grid min-h-screen place-items-center text-sm text-subtle">Loading canvas...</div>}
    >
      <ReactFlowProvider>
        <CanvasInner />
      </ReactFlowProvider>
    </Suspense>
  );
}
