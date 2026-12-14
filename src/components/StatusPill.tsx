const MAP: Record<string, { label: string; color: string; pulse?: boolean }> = {
  PENDING: { label: "Queued", color: "#fbbf24", pulse: true },
  PROCESSING: { label: "Extracting", color: "#67e8f9", pulse: true },
  DONE: { label: "Completed", color: "#34d399" },
  FAILED: { label: "Failed", color: "#fb7185" },
};

export default function StatusPill({ status }: { status?: string }) {
  const s = MAP[status ?? ""];
  if (!s) return null;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: s.color }}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.pulse ? "animate-pulse" : ""}`} style={{ background: s.color }} />
      {s.label}
    </span>
  );
}