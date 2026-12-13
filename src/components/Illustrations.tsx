import { useId } from "react";

const E = "#34d399";
const LINE = "rgba(255,255,255,.18)";
const MONO = "var(--font-geist-mono), ui-monospace, monospace";

function curve(x1: number, y1: number, x2: number, y2: number) {
  const mx = (x1 + x2) / 2;
  return `M${x1} ${y1} C${mx} ${y1},${mx} ${y2},${x2} ${y2}`;
}

/* ---------- decorative network (hero + closing backdrop) ---------- */
const NET_NODES: [number, number, number, boolean][] = [
  [60, 90, 5, false], [170, 40, 4, false], [250, 130, 7, true], [140, 190, 5, false],
  [330, 60, 5, false], [420, 170, 6, false], [350, 270, 8, true], [230, 300, 5, false],
  [120, 340, 4, false], [480, 70, 4, false], [540, 260, 5, false], [450, 370, 5, false],
  [300, 420, 5, false], [190, 450, 4, false],
];
const NET_EDGES: [number, number][] = [
  [0, 1], [1, 2], [0, 3], [3, 2], [2, 4], [2, 5], [4, 9], [5, 6], [5, 10], [3, 7],
  [7, 6], [7, 8], [6, 11], [6, 12], [12, 13], [8, 13], [9, 5], [10, 11],
];

export function NetArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 500" className={className} aria-hidden="true">
      {NET_EDGES.map(([a, b], i) => (
        <path key={i} d={`M${NET_NODES[a][0]} ${NET_NODES[a][1]} L${NET_NODES[b][0]} ${NET_NODES[b][1]}`} stroke={E} strokeOpacity=".28" strokeWidth="1.2" fill="none" />
      ))}
      {NET_NODES.map(([x, y, r, big], i) => (
        <g key={i}>
          {big && <circle cx={x} cy={y} r={r * 3} fill={E} opacity=".12" />}
          <circle cx={x} cy={y} r={r} fill={big ? E : "#0a1210"} stroke={E} strokeOpacity={big ? 1 : 0.7} strokeWidth="1.4" />
        </g>
      ))}
    </svg>
  );
}

/* ---------- FAQ illustration: a "?" hub answering five questions ---------- */
const FAQ_ICONS = [
  "M12 16V4M7 9l5-5 5 5M5 20h14", // upload
  "M9 9h10v10H9zM5 15V5h10", // merge
  "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3", // edit
  "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z", // lock
  "M20 12a8 8 0 11-2.3-5.7M20 4v5h-5", // retry
];

export function FaqArt({ className = "" }: { className?: string }) {
  const glow = `fa-${useId().replace(/:/g, "")}`;
  const cx = 180, cy = 150;
  return (
    <svg viewBox="0 0 360 300" className={className} role="img" aria-label="Illustration: a question mark connected to five topics">
      <defs>
        <radialGradient id={glow} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r="175">
          <stop offset="0" stopColor={E} stopOpacity=".28" />
          <stop offset="1" stopColor={E} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="300" fill={`url(#${glow})`} />
      <ellipse cx={cx} cy={cy} rx="128" ry="100" fill="none" stroke={E} strokeOpacity=".25" strokeDasharray="3 8" />
      {FAQ_ICONS.map((d, i) => {
        const a = ((-90 + i * 72) * Math.PI) / 180;
        const x = cx + 128 * Math.cos(a), y = cy + 100 * Math.sin(a);
        return (
          <g key={i}>
            <path d={`M${cx} ${cy} L${x} ${y}`} stroke={E} strokeOpacity=".35" strokeWidth="1.3" />
            <circle cx={x} cy={y} r="25" fill="#0a1210" stroke={E} strokeOpacity=".7" strokeWidth="1.4" />
            <g transform={`translate(${x - 11} ${y - 11}) scale(.92)`} fill="none" stroke={E} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={d} />
            </g>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="38" fill="none" stroke={E} strokeWidth="1.5" className="animate-ring" />
      <circle cx={cx} cy={cy} r="38" fill={E} />
      <text x={cx} y={cy + 17} textAnchor="middle" fontSize="52" fill="#04130d" style={{ fontFamily: "var(--font-serif-display), Georgia, serif", fontStyle: "italic" }}>
        ?
      </text>
    </svg>
  );
}

/* ---------- small figures for the three steps ---------- */
function Chip({ x, y, label, on }: { x: number; y: number; label: string; on?: boolean }) {
  return (
    <g opacity={on ? 1 : 0.55}>
      <rect x={x} y={y} width="52" height="20" rx="4" fill={E} fillOpacity={on ? 0.16 : 0.06} stroke={E} strokeOpacity=".6" />
      <text x={x + 26} y={y + 14} textAnchor="middle" fontSize="10" fill="#a7f3d0" style={{ fontFamily: MONO }}>{label}</text>
    </g>
  );
}

export function StepArt({ n, className = "" }: { n: 1 | 2 | 3; className?: string }) {
  return (
    <div className={`rounded-lg border border-white/[0.08] bg-[#0a1210] ${className}`}>
      <svg viewBox="0 0 176 112" className="block w-full" aria-hidden="true">
        {n === 1 && (
          <>
            <rect x="18" y="14" width="64" height="84" rx="4" fill="#0c1513" stroke={LINE} />
            <path d="M30 34h40M30 46h40M30 58h26M30 70h34M30 82h20" stroke="rgba(255,255,255,.28)" strokeWidth="2" strokeLinecap="round" />
            <path d="M82 56h12" stroke={E} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M90 51l5 5-5 5" stroke={E} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Chip x={104} y={20} label="PDF" on />
            <Chip x={104} y={46} label="DOCX" />
            <Chip x={104} y={72} label="TXT/MD" />
          </>
        )}
        {n === 2 && (
          <>
            <path d="M14 28h44M14 41h32M14 54h40M14 67h28M14 80h38" stroke="rgba(255,255,255,.28)" strokeWidth="2" strokeLinecap="round" />
            <path d="M66 56h18" stroke={E} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M80 51l5 5-5 5" stroke={E} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            {[[146, 28], [146, 56], [146, 84]].map(([x, y]) => (
              <path key={y} d={curve(104, 56, x, y)} stroke={E} strokeOpacity=".55" fill="none" />
            ))}
            <path d={curve(146, 28, 168, 18)} stroke={E} strokeOpacity=".55" fill="none" />
            <path d={curve(146, 28, 168, 38)} stroke={E} strokeOpacity=".55" fill="none" />
            <circle cx="104" cy="56" r="6" fill={E} />
            {[[146, 28], [146, 56], [146, 84]].map(([x, y]) => (
              <circle key={y} cx={x} cy={y} r="4.5" fill="#0a1210" stroke={E} strokeWidth="1.4" />
            ))}
            <circle cx="168" cy="18" r="3" fill="#0a1210" stroke={E} />
            <circle cx="168" cy="38" r="3" fill="#0a1210" stroke={E} />
          </>
        )}
        {n === 3 && (
          <>
            {[[78, 28], [78, 84]].map(([x, y]) => <path key={y} d={curve(24, 56, x, y)} stroke={LINE} fill="none" />)}
            {[[136, 14], [136, 40]].map(([x, y]) => <path key={y} d={curve(78, 28, x, y)} stroke={y === 40 ? E : LINE} strokeWidth={y === 40 ? 2 : 1} fill="none" />)}
            {[[136, 72], [136, 98]].map(([x, y]) => <path key={y} d={curve(78, 84, x, y)} stroke={LINE} fill="none" />)}
            <path d={curve(24, 56, 78, 28)} stroke={E} strokeWidth="2" fill="none" />
            <circle cx="24" cy="56" r="6" fill={E} />
            <circle cx="78" cy="28" r="5" fill="#0a1210" stroke={E} strokeWidth="1.6" />
            <circle cx="78" cy="84" r="5" fill="#0a1210" stroke={LINE} strokeWidth="1.4" />
            {[14, 72, 98].map((y) => <circle key={y} cx="136" cy={y} r="4.5" fill="#0a1210" stroke={LINE} strokeWidth="1.4" />)}
            <circle cx="136" cy="40" r="14" fill={E} opacity=".18" />
            <circle cx="136" cy="40" r="6" fill={E} />
          </>
        )}
      </svg>
    </div>
  );
}