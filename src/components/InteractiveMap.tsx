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
    <div className="rounded-lg border border-white/[0.1] bg-[#0a0f0e]">
      {/* plain title bar: a file name and a count, no fake window chrome */}
      <div className="font-code flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5 text-xs text-[#6b7c76]">
        <span>machine-learning-basics.md</span>
        <span>{NODES.length} concepts</span>
      </div>

      <div className="p-3 sm:p-5">
        {/* search bar */}
        <div className="flex items-center gap-2.5 rounded-md border border-white/[0.1] bg-[#07090a] px-3.5 py-2.5 text-left text-sm">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6b7c76" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" />
          </svg>
          <span className="min-h-5 flex-1 truncate text-[#e6efec]">
            {scenario.q.slice(0, n) || <span className="text-[#6b7c76]">Search your concepts...</span>}
            <span className="animate-caret ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-emerald-300" />
          </span>
          <span
            className={`font-code shrink-0 text-xs text-emerald-300 transition-opacity duration-300 ${
              done ? "opacity-100" : "opacity-0"
            }`}
          >
            {hits.size} match{hits.size > 1 ? "es" : ""}
          </span>
        </div>

        {/* map */}
        <div className="mt-3 overflow-x-auto">
          <svg viewBox="0 0 660 350" className="mx-auto max-h-[400px] min-w-[560px] w-full" role="img" aria-label="Example concept map about machine learning">
            {NODES.filter((x) => x.parent).map((x) => {
              const p = byId[x.parent!];
              const x1 = p.x + p.w, y1 = p.y + H / 2, x2 = x.x, y2 = x.y + H / 2, mx = (x1 + x2) / 2;
              const lit = done && path.has(x.id) && path.has(p.id);
              return (
                <path
                  key={x.id}
                  d={`M${x1} ${y1} C${mx} ${y1},${mx} ${y2},${x2} ${y2}`}
                  fill="none"
                  stroke={lit ? "#34d399" : "rgba(255,255,255,.16)"}
                  strokeWidth={lit ? 2 : 1.25}
                  strokeLinecap="round"
                  style={{ opacity: done && !lit ? 0.35 : 1, transition: "all .45s ease" }}
                />
              );
            })}

            {NODES.map((x, i) => {
              const isHit = done && hits.has(x.id);
              const inPath = done && path.has(x.id);
              const dim = done && !inPath;
              return (
                <g key={x.id} style={{ animation: "pop .5s ease both", animationDelay: `${i * 70}ms`, transformBox: "fill-box", transformOrigin: "center" }}>
                  <g style={{ opacity: dim ? 0.35 : 1, transition: "opacity .45s ease" }}>
                    <rect
                      x={x.x} y={x.y} width={x.w} height={H} rx={6}
                      fill={x.root ? "#34d399" : isHit ? "rgba(52,211,153,.2)" : "#0c1312"}
                      stroke={x.root ? "#34d399" : isHit ? "#34d399" : inPath ? "rgba(52,211,153,.55)" : "rgba(255,255,255,.16)"}
                      strokeWidth={isHit ? 1.75 : 1}
                      style={{ transition: "all .45s ease" }}
                    />
                    <text
                      x={x.x + x.w / 2} y={x.y + H / 2 + 4.5} textAnchor="middle" fontSize="13" fontWeight={x.root || isHit ? 600 : 500}
                      fill={x.root ? "#04130d" : isHit ? "#ecfdf5" : inPath ? "#d1fae5" : "#b9c8c2"}
                      style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif", transition: "fill .45s ease" }}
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
          <span className="font-code text-xs text-[#6b7c76]">try:</span>
          {SCENARIOS.map((s, i) => (
            <button
              key={s.q}
              onClick={() => pick(i)}
              className={`rounded-md border px-3 py-1 text-xs transition ${
                i === idx
                  ? "border-emerald-400/60 bg-emerald-400/10 text-emerald-200"
                  : "border-white/[0.1] text-[#8a9a94] hover:border-white/25 hover:text-white"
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