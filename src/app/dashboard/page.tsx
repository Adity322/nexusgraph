"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Logo from "@/components/Logo";
import StatusPill from "@/components/StatusPill";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast from "@/components/Toast";
import { useToast } from "@/lib/useToast";
import { authClient } from "@/lib/auth-client";
import { MAX_CHARS, MAX_FILE_BYTES } from "@/lib/limits";

type Canvas = { id: string; title: string; status: string; createdAt: string; nodeCount: number };

const grad = { background: "linear-gradient(135deg,#10b981,#14b8a6)" };

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const I_HOME = "M3 11l9-7 9 7M5 10v10h14V10";
const I_GRID = "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z";
const I_SEARCH = "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4";
const I_PLUS = "M12 5v14M5 12h14";
const I_TRASH = "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3";
const I_CLOSE = "M6 6l12 12M18 6L6 18";
const I_UPLOAD = "M12 16V4M7 9l5-5 5 5M5 20h14";
const I_FILE = "M7 3h7l5 5v13H7zM14 3v5h5";
const I_WARN = "M12 4l9 16H3zM12 10v4M12 17h.01";
const I_TEXT = "M5 6h14M5 11h14M5 16h9";
const I_LOGOUT = "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10";

function Constellation({ seed }: { seed: string }) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 4294967296;
  };
  const pts = Array.from({ length: 9 }, () => ({ x: 24 + rnd() * 192, y: 14 + rnd() * 72 }));
  const links = pts.map((_, i) => [i, (i * 3 + 2) % pts.length]);
  const gid = `cg-${seed.replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 240 100" className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <radialGradient id={gid} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#10b981" stopOpacity=".35" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={pts[0].x} cy={pts[0].y} rx="70" ry="48" fill={`url(#${gid})`} />
      {links.map(([a, b], i) => (
        <line key={i} x1={pts[a].x} y1={pts[a].y} x2={pts[b].x} y2={pts[b].y} stroke="rgba(52,211,153,.4)" strokeWidth="1" />
      ))}
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 5.5 : 3.2} fill={i === 0 ? "#34d399" : i % 2 ? "#67e8f9" : "#34d399"} opacity=".95" />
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
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"text" | "file">("text");
  const [dragging, setDragging] = useState(false);
  const [fileChars, setFileChars] = useState<number | null>(null);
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
      if (r.status === 401) {
        router.replace("/login");
        return;
      }
      const j = await r.json();
      setCanvases(Array.isArray(j.canvases) ? j.canvases : []);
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

  useEffect(() => {
    if (!canvases?.some((c) => c.status === "PENDING" || c.status === "PROCESSING")) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [canvases, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function openNew() {
    setError("");
    setOpen(true);
  }

  async function create() {
    setError("");
    if (tab === "file") {
      if (!file) return setError("Choose a file to upload");
    } else {
      if (!title.trim()) return setError("Give your canvas a name");
      if (text.trim().length < 20) return setError("Add at least 20 characters of notes");
    }
    setBusy(true);
    try {
      let r: Response;
      if (tab === "file" && file) {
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

      // the server trimmed the source: tell the person on the canvas they are about to land on
      if (j.truncated) {
        const what = tab === "file" ? "document" : "notes";
        sessionStorage.setItem(
          "nexus-notice",
          JSON.stringify({
            id: j.id,
            msg: `Your ${what} had ${Number(j.totalChars).toLocaleString()} characters. Only the first ${MAX_CHARS.toLocaleString()} were used to build this map.`,
          })
        );
      }
      setOpen(false);
      setBusy(false);
      setTitle("");
      setText("");
      setFile(null);
      setFileChars(null);
      router.push(`/canvas/${j.id}`);
    } catch (e) {
      setError(e instanceof Error && e.message !== "failed" ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  function pickFile(f: File | undefined | null) {
    if (!f) return;
    setError("");
    if (!/\.(pdf|docx|txt|md)$/i.test(f.name)) return setError("Unsupported file type. Use PDF, DOCX, TXT or MD.");
    if (f.size > MAX_FILE_BYTES) return setError("File is larger than 10 MB");
    setFile(f);
    setFileChars(null);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    // plain-text files can be counted right here; PDF and DOCX are counted on the server
    if (/\.(txt|md)$/i.test(f.name)) f.text().then((t) => setFileChars(t.trim().length)).catch(() => {});
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    pickFile(f);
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

  const list = canvases ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? list.filter((c) => c.title.toLowerCase().includes(q)) : list;
  }, [list, search]);
  const totalConcepts = list.reduce((n, c) => n + (Number(c.nodeCount) || 0), 0);
  const processing = list.filter((c) => c.status === "PENDING" || c.status === "PROCESSING").length;
  const ready = list.filter((c) => c.status === "DONE").length;
  const recent = list.slice(0, 4);

  if (isPending || !session) return null;

  const displayName = session.user.name?.trim() || session.user.email.split("@")[0];
  const firstName = displayName.split(" ")[0];
  const initial = firstName.charAt(0).toUpperCase();

  const stats = [
    { label: "Maps", value: list.length, color: "#34d399" },
    { label: "Concepts", value: totalConcepts, color: "#22d3ee" },
    { label: "Ready", value: ready, color: "#a3e635" },
    { label: "In progress", value: processing, color: "#fbbf24" },
  ];

  return (
    <div className="relative min-h-screen text-slate-100">
      {/* ambient light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            "radial-gradient(ellipse 55% 70% at 25% 0%, rgba(16,185,129,.18), transparent 70%), radial-gradient(ellipse 40% 55% at 85% 5%, rgba(34,211,238,.09), transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen max-w-[1600px]">
        {/* sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/[0.07] bg-[#070b0a]/80 px-5 py-6 backdrop-blur-xl lg:flex">
          <div className="px-2">
            <Logo href="/dashboard" />
          </div>

          <nav className="mt-9 space-y-1">
            <div className="flex items-center gap-3 rounded-xl border border-violet-400/20 bg-violet-400/[0.09] px-3 py-2.5 text-sm font-medium text-violet-200">
              <Icon d={I_HOME} size={17} /> Overview
            </div>
            <a href="#canvases" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 transition hover:bg-white/[0.05] hover:text-white">
              <Icon d={I_GRID} size={17} /> My canvases
              {canvases && <span className="ml-auto rounded-md bg-white/[0.06] px-1.5 py-0.5 text-xs text-slate-400">{list.length}</span>}
            </a>
          </nav>

          <div className="mt-8 min-h-0 flex-1 overflow-y-auto">
            <p className="px-3 text-xs font-medium uppercase tracking-wider text-slate-500">Recent</p>
            <div className="mt-2 space-y-0.5">
              {recent.length === 0 ? (
                <p className="px-3 py-2 text-sm text-slate-500">Nothing yet</p>
              ) : (
                recent.map((c) => (
                  <Link
                    key={c.id}
                    href={`/canvas/${c.id}`}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400/70" />
                    <span className="truncate">{c.title}</span>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-white/[0.07] pt-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={grad}>{initial}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">{displayName}</p>
              <p className="truncate text-xs text-slate-500">{session.user.email}</p>
            </div>
            <button onClick={signOut} title="Sign out" aria-label="Sign out" className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.07] hover:text-white">
              <Icon d={I_LOGOUT} size={17} />
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 pb-20 sm:px-8 lg:px-10">
          {/* top bar */}
          <header className="flex items-center justify-between py-5">
            <div className="lg:hidden">
              <Logo href="/dashboard" />
            </div>
            <div className="hidden text-sm text-slate-500 lg:block">Overview</div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <button onClick={signOut} className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/[0.05] hover:text-white lg:hidden">
                Sign out
              </button>
              <button
                onClick={openNew}
                className="btn-shine inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_30px_-8px_rgba(16,185,129,.8)] transition hover:-translate-y-0.5 hover:brightness-110"
                style={grad}
              >
                <Icon d={I_PLUS} size={16} /> New knowledge map
              </button>
            </div>
          </header>

          {/* hero */}
          <section className="animate-fade-up pb-7 pt-6">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
              Welcome back,{" "}
              <span style={{ background: "linear-gradient(90deg,#34d399,#22d3ee)", WebkitBackgroundClip: "text", color: "transparent" }}>{firstName}</span>
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-400">
              Turn dense notes and documents into concept maps, then explore how your ideas connect.
            </p>
          </section>

          {/* stats */}
          <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
                <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-25 blur-2xl" style={{ background: s.color }} aria-hidden="true" />
                <p className="relative text-3xl font-semibold tabular-nums tracking-tight text-white">{canvases === null ? "–" : s.value}</p>
                <p className="relative mt-1 text-sm text-slate-400">{s.label}</p>
              </div>
            ))}
          </section>

          {/* library */}
          <section id="canvases" className="scroll-mt-6 pt-10">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-semibold tracking-tight text-white">
                Your canvases {canvases && <span className="ml-1 text-base font-normal text-slate-500">{list.length}</span>}
              </h2>
              {list.length > 0 && (
                <div className="group relative w-full sm:w-72">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition group-focus-within:text-violet-300">
                    <Icon d={I_SEARCH} size={16} />
                  </span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search canvases"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/10"
                  />
                </div>
              )}
            </div>

            {canvases === null ? (
              <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[280px] animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]" />
                ))}
              </div>
            ) : list.length === 0 ? (
              <div className="relative overflow-hidden rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
                <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-96 -translate-x-1/2 rounded-full bg-violet-500/15 blur-3xl" aria-hidden="true" />
                <div className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl text-white" style={{ background: "linear-gradient(135deg,#10b981,#22d3ee)" }}>
                  <Icon d={I_PLUS} size={24} />
                </div>
                <p className="relative mt-5 text-lg font-medium text-white">No canvases yet</p>
                <p className="relative mx-auto mt-2 max-w-sm text-sm text-slate-400">Create your first map from notes or a PDF, DOCX or text file.</p>
                <button onClick={openNew} className="relative mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110" style={grad}>
                  Create your first map
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-sm text-slate-400">No canvases match &ldquo;{search}&rdquo;.</p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
                {filtered.map((c, i) => (
                  <article
                    key={c.id}
                    style={{ animationDelay: `${Math.min(i, 8) * 50}ms` }}
                    className="animate-fade-up group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition duration-300 hover:-translate-y-1 hover:border-violet-400/40 hover:bg-white/[0.05] hover:shadow-[0_20px_50px_-20px_rgba(16,185,129,.5)]"
                  >
                    <Link href={`/canvas/${c.id}`} className="block p-4">
                      <div className="relative h-32 overflow-hidden rounded-xl border border-white/[0.06] bg-[#090d0c]">
                        <Constellation seed={c.id} />
                      </div>
                      <h3 className="mt-4 truncate text-base font-semibold text-white transition group-hover:text-violet-200">{c.title}</h3>
                      <p className="mt-1 text-sm text-slate-400">
                        {new Date(c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                        {" · "}
                        {c.nodeCount} concepts
                      </p>
                      <div className="mt-4 flex items-center justify-between">
                        <StatusPill status={c.status} />
                        <span className="text-sm text-slate-400 transition group-hover:text-violet-300">
                          Open <span aria-hidden="true">→</span>
                        </span>
                      </div>
                    </Link>
                    {/* sits over the preview, anchored to the card's top-right corner of the padded preview */}
                    <button
                      onClick={() => setPendingDelete(c)}
                      aria-label={`Delete ${c.title}`}
                      className="absolute right-6 top-6 z-10 grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-[#090e0d]/85 text-slate-300 backdrop-blur transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Icon d={I_TRASH} size={15} />
                    </button>
                  </article>
                ))}

                {!search && (
                  <button
                    onClick={openNew}
                    className="group flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.015] text-slate-400 transition hover:border-violet-400/40 hover:bg-violet-500/[0.05] hover:text-violet-200"
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-xl border border-white/10 bg-white/[0.04] transition group-hover:border-violet-400/40">
                      <Icon d={I_PLUS} size={22} />
                    </span>
                    <span className="text-sm font-medium">New knowledge map</span>
                  </button>
                )}
              </div>
            )}
          </section>
        </main>
      </div>

      {open && (
        <div className="animate-fade-up fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            className="gborder relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#0a100e] p-6 shadow-2xl sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setOpen(false)} aria-label="Close" className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white">
              <Icon d={I_CLOSE} size={16} />
            </button>
            <h2 className="text-xl font-semibold tracking-tight text-white">New knowledge map</h2>
            <p className="mt-1 text-sm text-slate-400">Add your material and we will turn it into a concept map.</p>

            <label htmlFor="map-name" className="mt-6 block text-xs font-medium uppercase tracking-wide text-slate-400">Name</label>
            <input
              id="map-name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Machine Learning foundations"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/10"
            />

            {/* source switch */}
            <div className="relative mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1" role="tablist">
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg shadow-lg transition-transform duration-300 ease-out"
                style={{ ...grad, transform: tab === "file" ? "translateX(100%)" : "translateX(0)" }}
                aria-hidden="true"
              />
              {([
                ["text", "Paste text", I_TEXT],
                ["file", "Upload file", I_UPLOAD],
              ] as const).map(([k, label, ico]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => {
                    setTab(k);
                    setError("");
                  }}
                  className={`relative z-10 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors ${tab === k ? "text-white" : "text-slate-400 hover:text-slate-200"}`}
                >
                  <Icon d={ico} size={15} /> {label}
                </button>
              ))}
            </div>

            {tab === "text" ? (
              <div className="mt-4">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste your notes here (at least 20 characters)..."
                  className="h-52 w-full resize-y rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/10"
                />
                {(() => {
                  const len = text.length;
                  const over = len > MAX_CHARS;
                  const near = len >= MAX_CHARS * 0.9;
                  const tone = over ? "#fb7185" : near ? "#fbbf24" : "#10b981";
                  return (
                    <>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full transition-all duration-200" style={{ width: `${Math.min(100, (len / MAX_CHARS) * 100)}%`, background: tone }} />
                        </div>
                        <span className="text-xs tabular-nums" style={{ color: over || near ? tone : "#94a3b8" }}>
                          {len.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                        </span>
                      </div>
                      {over && (
                        <p role="alert" className="animate-fade-up mt-3 flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">
                          <span className="mt-0.5 shrink-0"><Icon d={I_WARN} size={16} /></span>
                          <span>
                            {(len - MAX_CHARS).toLocaleString()} characters over the limit. Only the first {MAX_CHARS.toLocaleString()} characters will be used.
                          </span>
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="mt-4">
                {file ? (
                  <div className="rounded-xl border border-violet-400/30 bg-violet-500/[0.07] p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-violet-300">
                        <Icon d={I_FILE} size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{file.name}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {file.name.split(".").pop()?.toUpperCase()} · {file.size >= 1048576 ? `${(file.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                          {fileChars !== null && <> · {fileChars.toLocaleString()} characters</>}
                        </p>
                      </div>
                      <label className="cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/5">
                        Replace
                        <input type="file" accept=".pdf,.docx,.txt,.md" onChange={onFile} className="hidden" />
                      </label>
                      <button
                        onClick={() => {
                          setFile(null);
                          setFileChars(null);
                        }}
                        aria-label="Remove file"
                        className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                      >
                        <Icon d={I_CLOSE} size={15} />
                      </button>
                    </div>
                    {fileChars !== null && fileChars > MAX_CHARS && (
                      <p role="alert" className="animate-fade-up mt-3 flex items-start gap-2.5 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
                        <span className="mt-0.5 shrink-0"><Icon d={I_WARN} size={16} /></span>
                        <span>This file is {(fileChars - MAX_CHARS).toLocaleString()} characters over the limit. Only the first {MAX_CHARS.toLocaleString()} will be used.</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      pickFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex h-52 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 text-center transition ${
                      dragging ? "border-violet-400/70 bg-violet-500/10" : "border-white/15 bg-white/[0.02] hover:border-violet-400/40 hover:bg-violet-500/[0.05]"
                    }`}
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-xl text-white" style={{ background: "linear-gradient(135deg,#10b981,#22d3ee)" }}>
                      <Icon d={I_UPLOAD} size={22} />
                    </span>
                    <span className="text-sm text-slate-200">
                      <span className="font-semibold text-violet-300">Click to browse</span> or drag a file here
                    </span>
                    <span className="flex flex-wrap items-center justify-center gap-1.5">
                      {["PDF", "DOCX", "TXT", "MD"].map((t) => (
                        <span key={t} className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs text-slate-300">{t}</span>
                      ))}
                      <span className="text-xs text-slate-500">up to 10 MB</span>
                    </span>
                    <input type="file" accept=".pdf,.docx,.txt,.md" onChange={onFile} className="hidden" />
                  </label>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Only the first {MAX_CHARS.toLocaleString()} characters of a document are used. Scanned (image-only) PDFs are not supported yet.
                </p>
              </div>
            )}

            {error && (
              <p role="alert" className="animate-fade-up mt-4 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-300">{error}</p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setOpen(false)} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5">Cancel</button>
              <button
                onClick={create}
                disabled={busy}
                className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_30px_-8px_rgba(16,185,129,.8)] transition hover:brightness-110 disabled:opacity-60"
                style={grad}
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
    </div>
  );
}