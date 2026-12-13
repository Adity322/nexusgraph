"use client";

import { useId } from "react";

type GNode = { x: number; y: number; r: number; label?: string };

const NODES: GNode[] = [
  { x: 300, y: 250, r: 15 },
  { x: 150, y: 210, r: 8, label: "Embeddings" },
  { x: 450, y: 120, r: 9, label: "Concepts" },
  { x: 75, y: 335, r: 7, label: "pgvector" },
  { x: 505, y: 325, r: 8, label: "Neural Networks" },
  { x: 215, y: 425, r: 9, label: "Deep Learning" },
  { x: 410, y: 440, r: 7, label: "Gemini" },
  { x: 300, y: 95, r: 6 },
  { x: 555, y: 200, r: 5 },
  { x: 45, y: 270, r: 5 },
  { x: 560, y: 430, r: 6 },
  { x: 60, y: 445, r: 5 },
];

const EDGES: [number, number][] = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6],
  [1, 7], [2, 7], [2, 8], [1, 9], [3, 9], [4, 8],
  [5, 11], [6, 10], [5, 6], [3, 5],
];

// edges that get a travelling "signal" dot
const SIGNALS = [0, 3, 5, 8, 12];

export default function AuthGraph({ className = "", fit = false }: { className?: string; fit?: boolean }) {
  // unique ids per instance: the page renders this twice (mobile backdrop + desktop panel)
  const uid = useId().replace(/:/g, "");
  const hub = `ag-hub-${uid}`, edge = `ag-edge-${uid}`, glow = `ag-glow-${uid}`, blur = `ag-blur-${uid}`, soft = `ag-soft-${uid}`;
  return (
    <svg
      viewBox={fit ? "0 40 600 440" : "0 0 600 800"}
      preserveAspectRatio={fit ? "xMidYMid meet" : "xMidYMid slice"}
      className={`${className}${fit ? " overflow-visible" : ""}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={hub} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#10b981" />
        </radialGradient>
        <linearGradient id={edge} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" stopOpacity=".6" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id={glow} cx="50%" cy="31%" r="45%">
          <stop offset="0" stopColor="#10b981" stopOpacity=".28" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${glow}-a`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#10b981" stopOpacity=".34" />
          <stop offset=".35" stopColor="#10b981" stopOpacity=".14" />
          <stop offset=".7" stopColor="#10b981" stopOpacity=".04" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${glow}-b`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#22d3ee" stopOpacity=".14" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
        <filter id={blur} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id={soft} x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>

      {!fit && <rect width="600" height="800" fill={`url(#${glow})`} />}
      {fit && (
        <>
          <circle cx="300" cy="250" r="330" fill={`url(#${glow}-a)`} />
          <circle cx="470" cy="400" r="200" fill={`url(#${glow}-b)`} />
        </>
      )}

      {/* slowly rotating orbit rings around the hub */}
      <g className="animate-spin-slow" style={{ transformOrigin: "300px 250px" }} opacity=".35">
        <circle cx="300" cy="250" r="110" fill="none" stroke="#34d399" strokeWidth="1" strokeDasharray="3 9" />
        <circle cx="300" cy="250" r="200" fill="none" stroke="#22d3ee" strokeWidth="1" strokeDasharray="2 12" />
      </g>

      {fit && EDGES.map(([a, b], i) => (
        <path
          key={`g${i}`}
          d={`M${NODES[a].x} ${NODES[a].y} L${NODES[b].x} ${NODES[b].y}`}
          fill="none"
          stroke="#34d399"
          strokeOpacity=".45"
          strokeWidth="3"
          filter={`url(#${blur})`}
        />
      ))}

      {EDGES.map(([a, b], i) => (
        <path
          key={i}
          d={`M${NODES[a].x} ${NODES[a].y} L${NODES[b].x} ${NODES[b].y}`}
          pathLength={1}
          fill="none"
          stroke={`url(#${edge})`}
          strokeWidth="1.4"
          strokeLinecap="round"
          className="animate-draw"
          style={{ animationDelay: `${0.2 + i * 0.12}s` }}
        />
      ))}

      {SIGNALS.map((ei, i) => {
        const [a, b] = EDGES[ei];
        return (
          <circle key={ei} r="3" fill="#d1fae5" className="motion-reduce:hidden">
            <animateMotion
              dur={`${4 + i * 0.9}s`}
              begin={`${2 + i * 0.7}s`}
              repeatCount="indefinite"
              path={`M${NODES[a].x} ${NODES[a].y} L${NODES[b].x} ${NODES[b].y}`}
            />
          </circle>
        );
      })}

      {NODES.map((n, i) => (
        <g key={i}>
          {fit && (
            <circle
              cx={n.x} cy={n.y} r={n.r * (i === 0 ? 2.6 : 2)}
              fill={i === 0 ? "#34d399" : i % 2 ? "#22d3ee" : "#34d399"}
              opacity={i === 0 ? 0.6 : 0.4}
              filter={`url(#${blur})`}
            />
          )}
          <circle cx={n.x} cy={n.y} r={n.r} fill="#34d399" className="animate-ring" style={{ animationDelay: `${i * 0.35}s` }} />
          <circle
            cx={n.x} cy={n.y} r={n.r}
            fill={i === 0 ? `url(#${hub})` : i % 2 ? "#22d3ee" : "#34d399"}
            stroke="rgba(255,255,255,.55)"
            strokeWidth={i === 0 ? 2 : 1}
          />
          {n.label && (
            <text
              x={n.x} y={n.y - n.r - 9} textAnchor="middle" fontSize="12" fill="#cbd5e1" opacity=".8"
              style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}
            >
              {n.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}