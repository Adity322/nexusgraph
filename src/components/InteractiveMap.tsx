"use client";

import { useEffect, useMemo, useState } from "react";

type MNode = { id: string; label: string; x: number; y: number; w: number; parent?: string; root?: boolean };

const H = 40;
const NODES: MNode[] = [
  { id: "ml", label: "Machine Learning", x: 20, y: 170, w: 160, root: true },
  { id: "sup", label: "Supervised Learning", x: 250, y: 70, w: 170, parent: "ml" },
  { id: "uns", label: "Unsupervised Learning", x: 250, y: 170, w: 170, parent: "ml" },
  { id: "nn", label: "Neural Networks", x: 250, y: 270, w: 170, parent: "ml" },
  { id: "cls", label: "Classification", x: 490, y: 30, w: 150, parent: "sup" },
  { id: "reg", label: "Regression", x: 490, y: 95, w: 150, parent: "sup" },
  { id: "clu", label: "Clustering", x: 490, y: 170, w: 150, parent: "uns" },
  { id: "dl", label: "Deep Learning", x: 490, y: 245, w: 150, parent: "nn" },
  { id: "bp", label: "Backpropagation", x: 490, y: 305, w: 150, parent: "nn" },
];

const SCENARIOS = [
  { q: "how do models learn?", hits: ["dl", "bp"] },
  { q: "grouping unlabeled data", hits: ["clu"] },
  { q: "predicting a number", hits: ["reg"] },
];

const TYPE_MS = 45;

export default function InteractiveMap({ auto = false, initial = 0 }: { auto?: boolean; initial?: number }) {
  const [{ idx, n }, setState] = useState({ idx: initial, n: 0 });
  const [cycling, setCycling] = useState(auto);

  const scenario = SCENARIOS[idx];
  const done = n >= scenario.q.length;

  // type the query out, one character at a time
  useEffect(() => {
    const len = SCENARIOS[idx].q.length;
    const t = setInterval(() => {
      setState((s) => (s.idx === idx && s.n < len ? { ...s, n: s.n + 1 } : s));
    }, TYPE_MS);
    return () => clearInterval(t);
  }, [idx]);

  // auto-cycle through the example searches until the visitor clicks one
  useEffect(() => {
    if (!cycling) return;
    const t = setTimeout(
      () => setState({ idx: (idx + 1) % SCENARIOS.length, n: 0 }),
      SCENARIOS[idx].q.length * TYPE_MS + 2800,
    );
    return () => clearTimeout(t);
  }, [cycling, idx]);

  const byId = useMemo(() => Object.fromEntries(NODES.map((x) => [x.id, x])), []);
  const path = useMemo(() => {
    const set = new Set<string>();
    for (const h of SCENARIOS[idx].hits) {
      let cur: string | undefined = h;
      while (cur) {
        set.add(cur);
        cur = byId[cur].parent;
      }
    }
    return set;
  }, [idx, byId]);
  const hits = new Set(scenario.hits);

  function pick(i: number) {
    setCycling(false);
    setState({ idx: i, n: 0 });
  }

  return (
    <div className="gborder rounded-3xl bg-[#0b0d15]/85 shadow-2xl backdrop-blur-xl">
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b border-white/5 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
        <span className="ml-3 truncate text-xs text-slate-500">Machine Learning basics · NexusGraph</span>
      </div>

      <div className="p-3 sm:p-5">
        {/* search bar */}
        <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-left text-sm">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" />
          </svg>
          <span className="min-h-5 flex-1 truncate text-slate-200">
            {scenario.q.slice(0, n) || <span className="text-slate-500">Search your concepts...</span>}
            <span className="animate-caret ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-violet-300" />
          </span>
          <span
            className={`shrink-0 rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 py-0.5 text-xs font-medium text-violet-200 transition-opacity duration-300 ${
              done ? "opacity-100" : "opacity-0"
            }`}
          >
            {hits.size} match{hits.size > 1 ? "es" : ""}
          </span>
        </div>

        {/* map */}
        <div className="mt-3 overflow-x-auto">
          <svg viewBox="0 0 660 350" className="mx-auto min-w-[560px] w-full" role="img" aria-label="Example concept map about machine learning">
            <defs>
              <linearGradient id="im-root" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#7c5cff" />
                <stop offset="1" stopColor="#38bdf8" />
              </linearGradient>
            </defs>

            {NODES.filter((x) => x.parent).map((x) => {
              const p = byId[x.parent!];
              const x1 = p.x + p.w, y1 = p.y + H / 2, x2 = x.x, y2 = x.y + H / 2, mx = (x1 + x2) / 2;
              const lit = done && path.has(x.id) && path.has(p.id);
              return (
                <path
                  key={x.id}
                  d={`M${x1} ${y1} C${mx} ${y1},${mx} ${y2},${x2} ${y2}`}
                  fill="none"
                  stroke={lit ? "#a78bfa" : "rgba(148,163,184,.3)"}
                  strokeWidth={lit ? 2.6 : 1.5}
                  strokeLinecap="round"
                  style={{ opacity: done && !lit ? 0.25 : 1, transition: "all .5s ease" }}
                />
              );
            })}

            {NODES.map((x, i) => {
              const isHit = done && hits.has(x.id);
              const inPath = done && path.has(x.id);
              const dim = done && !inPath;
              return (
                <g key={x.id} style={{ animation: "pop .5s ease both", animationDelay: `${i * 70}ms`, transformBox: "fill-box", transformOrigin: "center" }}>
                  <g style={{ opacity: dim ? 0.3 : 1, transition: "opacity .5s ease", filter: isHit ? "drop-shadow(0 0 10px rgba(167,139,250,.65))" : "none" }}>
                    <rect
                      x={x.x} y={x.y} width={x.w} height={H} rx={12}
                      fill={x.root ? "url(#im-root)" : isHit ? "rgba(124,92,255,.38)" : inPath ? "rgba(124,92,255,.14)" : "rgba(255,255,255,.04)"}
                      stroke={isHit ? "#c4b5fd" : inPath ? "rgba(167,139,250,.6)" : "rgba(255,255,255,.12)"}
                      strokeWidth={isHit ? 1.8 : 1}
                      style={{ transition: "all .5s ease" }}
                    />
                    <text
                      x={x.x + x.w / 2} y={x.y + H / 2 + 4.5} textAnchor="middle" fontSize="13" fontWeight={x.root || isHit ? 600 : 500}
                      fill={x.root || isHit ? "#fff" : inPath ? "#e9e5ff" : "#cbd5e1"}
                      style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif", transition: "fill .5s ease" }}
                    >
                      {x.label}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* try-it chips */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Try:</span>
          {SCENARIOS.map((s, i) => (
            <button
              key={s.q}
              onClick={() => pick(i)}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                i === idx
                  ? "border-violet-400/50 bg-violet-400/15 text-violet-100"
                  : "border-white/10 text-slate-400 hover:border-white/25 hover:text-white"
              }`}
            >
              {s.q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}