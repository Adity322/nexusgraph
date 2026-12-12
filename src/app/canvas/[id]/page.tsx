"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, Controls, MiniMap, Handle, Position,
  useNodesState, useEdgesState, useReactFlow,
  type Node, type Edge, type NodeProps, type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import StatusPill from "@/components/StatusPill";
import { layoutMindMap, NODE_W, NODE_H, type CNode } from "@/lib/layout";

const PALETTE = ["#a78bfa", "#38bdf8", "#34d399", "#fbbf24", "#fb7185", "#f472b6"];
const colorFor = (d: number) => PALETTE[d % PALETTE.length];

type ConceptData = { label: string; depth: number; mentions: number; isCenter: boolean };
type Api = { id: string; title: string; status: string; createdAt: string; nodes: CNode[] };

function ConceptNode({ data, selected }: NodeProps<Node<ConceptData>>) {
  const c = colorFor(data.depth);
  return (
    <div
      className="flex items-center gap-3 rounded-2xl border px-4 py-3 backdrop-blur-xl transition-shadow"
      style={{
        width: NODE_W,
        minHeight: NODE_H,
        borderColor: selected ? c : "rgba(255,255,255,0.10)",
        boxShadow: selected ? `0 0 0 1px ${c}, 0 10px 40px -10px ${c}88` : "0 10px 30px -12px rgba(0,0,0,.6)",
        background: data.isCenter ? `linear-gradient(135deg, ${c}33, rgba(255,255,255,0.04))` : "rgba(255,255,255,0.04)",
      }}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c, boxShadow: `0 0 12px ${c}` }} />
      <span className={`flex-1 leading-snug text-slate-100 ${data.isCenter ? "text-[15px] font-semibold" : "text-sm font-medium"}`}>
        {data.label}
      </span>
      {data.mentions > 1 && (
        <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: `${c}22`, color: c }}>
          x{data.mentions}
        </span>
      )}
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

const nodeTypes: NodeTypes = { concept: ConceptNode };

function CanvasInner() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { fitView } = useReactFlow();

  const [data, setData] = useState<Api | null>(null);
  const [missing, setMissing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<ConceptData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const lastCount = useRef(0);
  const [doneMsg, setDoneMsg] = useState("");
const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");

useEffect(() => {
  setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
}, []);

async function enableNotify() {
  const p = await Notification.requestPermission();
  setPerm(p);
}
const prevStatus = useRef<string | null>(null);

  // load once, then poll while the worker is still extracting
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const r = await fetch(`/api/canvases/${id}`, { cache: "no-store" });
        if (r.status === 404) return setMissing(true);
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
  }, [id]);

  const placed = useMemo(() => (data ? layoutMindMap(data.title, data.nodes) : []), [data]);
  // completion: banner, fit the map into view, desktop notification if the tab is hidden
useEffect(() => {
  if (!data) return;
  const was = prevStatus.current;
  prevStatus.current = data.status;
  if ((was === "PENDING" || was === "PROCESSING") && data.status === "DONE") {
    setDoneMsg(`Your map is ready: ${data.nodes.length} concepts extracted`);
    setTimeout(() => fitView({ duration: 600, padding: 0.25 }), 150);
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
  useEffect(() => {
    setNodes(
      placed.map((p) => ({
        id: p.id,
        type: "concept",
        position: { x: p.x, y: p.y },
        data: { label: p.label, depth: p.depth, mentions: p.mentions, isCenter: !!p.isCenter },
      }))
    );
    setEdges(
      placed
        .filter((p) => p.parentId)
        .map((p) => ({
          id: `e-${p.id}`,
          source: p.parentId!,
          target: p.id,
          type: "default",
          style: { stroke: colorFor(p.depth), strokeOpacity: 0.45, strokeWidth: 1.6 },
        }))
    );
    if (placed.length !== lastCount.current) {
      lastCount.current = placed.length;
      const t = setTimeout(() => fitView({ duration: 500, padding: 0.25 }), 80);
      return () => clearTimeout(t);
    }
  }, [placed, setNodes, setEdges, fitView]);

  const select = useCallback(
    (nid: string | null) => {
      setSelectedId(nid);
      setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === nid })));
    },
    [setNodes]
  );

  const selected = data?.nodes.find((n) => n.id === selectedId) ?? null;
  const parent = selected?.parentId ? data?.nodes.find((n) => n.id === selected.parentId) : null;
  const children = selected ? (data?.nodes.filter((n) => n.parentId === selected.id) ?? []) : [];

  async function remove() {
    if (!confirm("Delete this canvas? This cannot be undone.")) return;
    await fetch(`/api/canvases/${id}`, { method: "DELETE" });
    router.push("/");
  }

  if (missing) {
    return (
      <div className="grid min-h-screen place-items-center text-center">
        <div>
          <p className="text-lg font-medium text-white">Canvas not found</p>
          <Link href="/" className="mt-3 inline-block text-sm text-violet-300 hover:text-violet-200">Back to canvases</Link>
        </div>
      </div>
    );
  }

  const working = data && (data.status === "PENDING" || data.status === "PROCESSING");

  return (
    <div className="fixed inset-0 bg-[#07080d]">
      <header className="absolute inset-x-0 top-0 z-20 flex h-16 items-center gap-4 border-b border-white/10 bg-[#07080d]/70 px-5 backdrop-blur-xl">
        <Link href="/" className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 hover:bg-white/5">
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
        <button
          onClick={remove}
          className="ml-auto rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-400 hover:bg-white/5 hover:text-rose-300"
        >
          Delete
        </button>
      </header>

      <div className="absolute inset-x-0 bottom-0 top-16">
        <ReactFlow
  nodes={nodes}
  edges={edges}
  onNodesChange={onNodesChange}
  onEdgesChange={onEdgesChange}
  nodeTypes={nodeTypes}
  colorMode="dark"
  minZoom={0.15}
  maxZoom={1.6}
  fitView
  fitViewOptions={{ padding: 0.25 }}
  nodesConnectable={false}
  panOnDrag
  panOnScroll
  zoomOnScroll={false}
  onNodeClick={(_, n) => select(n.id)}
  onPaneClick={() => select(null)}
  className="!bg-transparent"
>
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.3} color="rgba(255,255,255,0.09)" />
          <Controls showInteractive={false} position="bottom-left" />
          <MiniMap
            pannable
            zoomable
            position="bottom-right"
            nodeColor={(n) => colorFor((n.data as ConceptData).depth)}
            maskColor="rgba(7,8,13,0.75)"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12 }}
          />
        </ReactFlow>
      </div>

      {working && nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 top-16 z-10 grid place-items-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-pulse rounded-full" style={{ background: "linear-gradient(135deg,#7c5cff,#38bdf8)" }} />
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


{data?.status === "DONE" && data.nodes.length === 0 && (
  <div className="pointer-events-none absolute inset-0 top-16 z-10 grid place-items-center text-center">
    <div>
      <p className="font-medium text-white">No concepts were extracted</p>
      <p className="mt-1 text-xs text-slate-500">The model returned nothing usable for this text. Try longer, more structured notes.</p>
    </div>
  </div>
)}

      {selected && (
        <aside className="absolute right-4 top-20 z-20 w-72 rounded-2xl border border-white/10 bg-[#0d0f17]/85 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-base font-semibold text-white">{selected.label}</h2>
            <button onClick={() => select(null)} className="text-slate-400 hover:text-white">x</button>
          </div>
          <p className="mt-1 text-xs text-slate-400">{parent ? `Under ${parent.label}` : "Top-level concept"}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-slate-300">Mentioned {selected.mentions}x</span>
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-slate-300">{children.length} sub-concepts</span>
          </div>
          {children.length > 0 && (
            <ul className="mt-3 space-y-1">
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
          )}
        </aside>
      )}
    </div>
  );
}

export default function CanvasPage() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}