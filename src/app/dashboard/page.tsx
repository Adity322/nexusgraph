"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import StatusPill from "@/components/StatusPill";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast from "@/components/Toast";
import { useToast } from "@/lib/useToast";
import { authClient } from "@/lib/auth-client";

type Canvas = { id: string; title: string; status: string; createdAt: string; nodeCount: number };

function Constellation({ seed }: { seed: string }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };
  const pts = Array.from({ length: 7 }, () => ({ x: 12 + rnd() * 216, y: 10 + rnd() * 60 }));
  return (
    <svg viewBox="0 0 240 80" className="h-20 w-full">
      {pts.slice(1).map((p, i) => (
        <line key={i} x1={pts[0].x} y1={pts[0].y} x2={p.x} y2={p.y} stroke="rgba(167,139,250,.35)" />
      ))}
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 5 : 3} fill={i === 0 ? "#a78bfa" : "#38bdf8"} opacity={i === 0 ? 1 : 0.8} />
      ))}
    </svg>
  );
}

export default function Home() {
  const router = useRouter();
  const [canvases, setCanvases] = useState<Canvas[] | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { toast, show, hide } = useToast();
  const [pendingDelete, setPendingDelete] = useState<Canvas | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { data: session, isPending } = authClient.useSession();

useEffect(() => {
  if (!isPending && !session) router.replace("/login");
}, [isPending, session, router]);

async function signOut() {
  await authClient.signOut();
  router.replace("/login");
}
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/canvases", { cache: "no-store" });
      if (r.status === 401) { router.replace("/login"); return; }
      const j = await r.json();
      setCanvases(j.canvases);
    } catch {
      setCanvases((c) => c ?? []);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);
useEffect(() => {
  const m = sessionStorage.getItem("nexus-toast");
  if (m) {
    sessionStorage.removeItem("nexus-toast");
    show(m);
  }
}, [show]);
  // refresh the list when you come back to this page or tab
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) load();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  // keep the list fresh while something is still being extracted
  useEffect(() => {
    if (!canvases?.some((c) => c.status === "PENDING" || c.status === "PROCESSING")) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [canvases, load]);

  // Escape closes the modal
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function create() {
    setError("");
    if (!file && !title.trim()) return setError("Give your canvas a name");
    if (!file && text.trim().length < 20) return setError("Add at least 20 characters of notes, or upload a file");
    setBusy(true);
    try {
      let r: Response;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", title.trim());
        r = await fetch("/api/sources/upload", { method: "POST", body: fd });
      } else {
        r = await fetch("/api/sources", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), text }),
        });
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? "failed");

      // reset everything so the form is clean when you come back
      setOpen(false);
      setBusy(false);
      setTitle("");
      setText("");
      setFile(null);
      router.push(`/canvas/${j.id}`);
    } catch (e) {
      setError(e instanceof Error && e.message !== "failed" ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
  }

 async function confirmRemove() {
  const c = pendingDelete;
  if (!c) return;
  setDeleting(true);
  try {
    const r = await fetch(`/api/canvases/${c.id}`, { method: "DELETE" });
    if (!r.ok) throw new Error("delete failed");
    show(`Deleted canvas "${c.title}"`);
    load();
  } catch {
    show("Could not delete the canvas. Please try again.", "error");
  } finally {
    setDeleting(false);
    setPendingDelete(null);
  }
}
if (isPending || !session) return null;
  return (
    <main className="mx-auto max-w-6xl px-6 pb-24">
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-3">
          <div
            className="grid h-9 w-9 place-items-center rounded-xl"
            style={{ background: "linear-gradient(135deg,#7c5cff,#38bdf8)" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
              <circle cx="6" cy="12" r="2.2" />
              <circle cx="18" cy="6" r="2.2" />
              <circle cx="18" cy="18" r="2.2" />
              <path d="M8 11l8-4M8 13l8 4" />
            </svg>
          </div>
          <span className="text-lg font-semibold tracking-tight text-white">NexusGraph</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-slate-400 sm:inline">
            {session.user.email}
          </span>
          <button
            onClick={signOut}
            className="rounded-xl border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
          >
            Sign out
          </button>
          <button
            onClick={() => {
              setError("");
              setOpen(true);
            }}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
            style={{ background: "linear-gradient(135deg,#7c5cff,#5b8cff)" }}
          >
            + New canvas
          </button>
        </div>
      </header>

      <section className="pb-10 pt-14">
        <h1 className="max-w-2xl text-5xl font-semibold leading-[1.1] tracking-tight text-white">
          Your notes, <span style={{ background: "linear-gradient(90deg,#a78bfa,#38bdf8)", WebkitBackgroundClip: "text", color: "transparent" }}>mapped</span>.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-400">
          Paste notes or upload a PDF, Word or text file and NexusGraph turns it into a structured concept map you can explore. Every extraction gets its own canvas.
        </p>
      </section>

      {canvases === null ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : canvases.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-14 text-center">
          <p className="text-lg font-medium text-white">No canvases yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-400">
            Create your first canvas by pasting some notes or uploading a PDF, DOCX or text file.
          </p>
          <button
            onClick={() => setOpen(true)}
            className="mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ background: "linear-gradient(135deg,#7c5cff,#5b8cff)" }}
          >
            Create canvas
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {canvases.map((c) => (
            <Link
              key={c.id}
              href={`/canvas/${c.id}`}
              className="group relative rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl transition hover:border-white/25 hover:bg-white/[0.06]"
            >
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setPendingDelete(c);
                }}
                className="absolute right-3 top-3 rounded-lg border border-white/10 px-2 py-1 text-xs text-slate-400 opacity-0 transition hover:bg-white/10 hover:text-white group-hover:opacity-100"
              >
                Delete
              </button>
              <Constellation seed={c.id} />
              <h3 className="mt-3 truncate text-base font-semibold text-white">{c.title}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {new Date(c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                {" · "}
                {c.nodeCount} concepts
              </p>
              <div className="mt-4">
                <StatusPill status={c.status} />
              </div>
            </Link>
          ))}
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-xl rounded-3xl border border-white/10 bg-[#0d0f17] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              x
            </button>

            <h2 className="text-xl font-semibold text-white">New canvas</h2>
            <p className="mt-1 text-sm text-slate-400">Name it, add your notes or a file, and we will build the map.</p>

            <label className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400">Name</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Machine Learning basics"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400/60"
            />

            <div className="mt-4 flex items-center justify-between">
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">Notes</label>
              <label className="cursor-pointer text-xs text-violet-300 hover:text-violet-200">
                Upload PDF, DOCX, TXT or MD
                <input type="file" accept=".pdf,.docx,.txt,.md" onChange={onFile} className="hidden" />
              </label>
            </div>

            {file ? (
              <div className="mt-1.5 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm">
                <span className="truncate text-white">
                  {file.name} <span className="text-slate-500">({Math.max(1, Math.round(file.size / 1024))} KB)</span>
                </span>
                <button onClick={() => setFile(null)} className="ml-3 shrink-0 text-xs text-slate-400 hover:text-white">
                  Remove
                </button>
              </div>
            ) : (
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={9}
                placeholder="Paste your notes here..."
                className="mt-1.5 w-full resize-y rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400/60"
              />
            )}
            <p className="mt-2 text-xs text-slate-500">
              Large files are trimmed to the first ~40,000 characters. Scanned (image-only) PDFs are not supported yet.
            </p>

            {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setOpen(false)}
                className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                onClick={create}
                disabled={busy}
                className="rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                style={{ background: "linear-gradient(135deg,#7c5cff,#5b8cff)" }}
              >
                {busy ? "Creating..." : "Create map"}
              </button>
            </div>
          </div>
        </div>
      )}
      <Toast toast={toast} onClose={hide} />
<ConfirmDialog
  open={!!pendingDelete}
  title={`Delete "${pendingDelete?.title ?? ""}"?`}
  message={`This canvas and its ${pendingDelete?.nodeCount ?? 0} concepts will be permanently deleted. This cannot be undone.`}
  busy={deleting}
  onConfirm={confirmRemove}
  onCancel={() => setPendingDelete(null)}
/>
    </main>
  );
}