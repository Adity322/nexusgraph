const MAP: Record<string, { label: string; color: string; pulse?: boolean }> = {
  PENDING: { label: "Queued", color: "var(--caution)", pulse: true },
  PROCESSING: { label: "Extracting", color: "var(--caution)", pulse: true },
  DONE: { label: "Completed", color: "var(--brand)" },
  FAILED: { label: "Failed", color: "var(--danger)" },
};

export default function StatusPill({ status }: { status?: string }) {
  const s = MAP[status ?? ""];
  if (!s) return null;
  return (
    <span className="inline-flex items-center gap-2 text-xs font-medium" style={{ color: s.color }}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${s.pulse ? "animate-pulse" : ""}`}
        style={{ background: s.color }}
      />
      {s.label}
    </span>
  );
}
