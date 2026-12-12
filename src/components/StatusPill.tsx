const MAP: Record<string, { label: string; color: string; pulse?: boolean }> = {
  PENDING: { label: "Queued", color: "#fbbf24", pulse: true },
  PROCESSING: { label: "Extracting", color: "#38bdf8", pulse: true },
  DONE: { label: "Completed", color: "#34d399" },
  FAILED: { label: "Failed", color: "#fb7185" },
};

export default function StatusPill({ status }: { status?: string }) {
  const s = MAP[status ?? ""];
  if (!s) return null;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium"
      style={{ borderColor: `${s.color}55`, background: `${s.color}14`, color: s.color }}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.pulse ? "animate-pulse" : ""}`} style={{ background: s.color }} />
      {s.label}
    </span>
  );
}