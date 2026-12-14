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

type PreviewNode = { id: string; label: string; parentId: string | null };
type Canvas = { id: string; title: string; status: string; createdAt: string; nodeCount: number; nodes?: PreviewNode[] };

const solid = "bg-emerald-400 text-[#04130d] hover:bg-emerald-300";

// status colour for the small dots in the sidebar list
const dotClass = (status: string) =>
  status === "DONE" ? "bg-emerald-400" : status === "FAILED" ? "bg-rose-400" : "animate-pulse bg-amber-300";

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const I_HOME = "M3 11l9-7 9 7M5 10v10h14V10";
const I_SEARCH = "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4";
const I_PLUS = "M12 5v14M5 12h14";
const I_TRASH = "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3";
const I_CLOSE = "M6 6l12 12M18 6L6 18";
const I_UPLOAD = "M12 16V4M7 9l5-5 5 5M5 20h14";
const I_FILE = "M7 3h7l5 5v13H7zM14 3v5h5";
const I_WARN = "M12 4l9 16H3zM12 10v4M12 17h.01";
const I_TEXT = "M5 6h14M5 11h14M5 16h9";
const I_LOGOUT = "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10";

// shorten a label to fit a pill; drop a dangling 1-2 letter stub ("Neural Ne…" -> "Neural…")
const short = (text: string, max: number) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const space = cut.lastIndexOf(" ");
  const stub = space >= 4 && cut.length - space - 1 < 3;
  return `${(stub ? cut.slice(0, space) : cut).trimEnd()}…`;
};

/* a real miniature of the map: the actual root, its biggest top-level concepts (named), and their sub-concepts */
function MapPreview({ title, nodes, count, status }: { title: string; nodes?: PreviewNode[]; count: number; status: string }) {
  if (!nodes || nodes.length === 0) {
    const building = status === "PENDING" || status === "PROCESSING";
    return (
      <div className="font-code grid h-full place-items-center text-xs text-[#6b7c76]">
        {building ? <span className="animate-pulse">building the map...</span> : count > 0 ? `${count} concepts` : "no concepts"}
      </div>
    );
  }

  const ids = new Set(nodes.map((n) => n.id));
  const kids = new Map<string, PreviewNode[]>();
  const roots: PreviewNode[] = [];
  for (const n of nodes) {
    if (n.parentId && ids.has(n.parentId)) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]);
    else roots.push(n);
  }
  // one root is the centre; several roots hang off the canvas title, like on the real canvas
  const single = roots.length === 1;
  const rootLabel = single ? roots[0].label : title;
  const level1 = single ? (kids.get(roots[0].id) ?? []) : roots;
  const weight = (n: PreviewNode): number => 1 + (kids.get(n.id) ?? []).reduce((sum, k) => sum + weight(k), 0);
  const biggest = new Set([...level1].sort((x, y) => weight(y) - weight(x)).slice(0, 3));
  const top = level1.filter((n) => biggest.has(n));
  const subOf = (n: PreviewNode) => (kids.get(n.id) ?? []).slice(0, 3);
  const shown = 1 + top.length + top.reduce((sum, n) => sum + subOf(n).length, 0);
  const more = Math.max(0, count - shown);

  const W = 250, H = 146, pad = 10;
  const rootW = Math.min(188, Math.max(96, rootLabel.length * 6.8 + 30));
  const cell = (W - 2 * pad) / Math.max(top.length, 1);
  const pw = Math.min(100, cell - 6);
  const rootY = top.length ? 12 : H / 2 - 14;
  const l1Y = 62, l2Y = 100;
  const font = { fontFamily: "var(--font-geist-sans), system-ui, sans-serif" };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Preview of ${title}`}>
      {top.map((n, i) => {
        const cx = pad + cell * (i + 0.5);
        const sub = subOf(n);
        return (
          <g key={n.id}>
            <path d={`M${W / 2} ${rootY + 24} C${W / 2} ${l1Y - 14},${cx} ${l1Y - 14},${cx} ${l1Y}`} fill="none" stroke="rgba(52,211,153,.45)" strokeWidth="1" />
            {sub.length > 0 && <path d={`M${cx} ${l1Y + 22} V${l2Y + (sub.length - 1) * 14 + 4}`} stroke="rgba(52,211,153,.3)" strokeWidth="1" />}
            <rect x={cx - pw / 2} y={l1Y} width={pw} height="22" rx="6" fill="#0c1312" stroke="rgba(52,211,153,.65)" />
            <text x={cx} y={l1Y + 14.5} textAnchor="middle" fontSize="10" fill="#d7efe5" style={font}>
              {short(n.label, Math.floor((pw - 12) / 5.5))}
            </text>
            {sub.map((c, j) => {
              const w = Math.min(pw - 6, Math.max(22, c.label.length * 3.6));
              return <rect key={c.id} x={cx - w / 2} y={l2Y + j * 14} width={w} height="8" rx="3" fill="#0c1312" stroke="rgba(52,211,153,.45)" strokeWidth=".8" />;
            })}
          </g>
        );
      })}
      <rect x={(W - rootW) / 2} y={rootY} width={rootW} height="24" rx="7" fill="#34d399" />
      <text x={W / 2} y={rootY + 15.5} textAnchor="middle" fontSize="11" fontWeight="600" fill="#04130d" style={font}>
        {short(rootLabel, Math.floor((rootW - 18) / 6.6))}
      </text>
      {more > 0 && (
        <text x={W - 8} y={H - 6} textAnchor="end" fontSize="8" fill="#6b7c76" style={{ fontFamily: "var(--font-geist-mono), monospace" }}>
          +{more} more
        </text>
      )}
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
  const [tileDrag, setTileDrag] = useState(false);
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

  const list = useMemo(() => canvases ?? [], [canvases]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? list.filter((c) => c.title.toLowerCase().includes(q)) : list;
  }, [list, search]);
  const totalConcepts = list.reduce((n, c) => n + (Number(c.nodeCount) || 0), 0);
  const processing = list.filter((c) => c.status === "PENDING" || c.status === "PROCESSING").length;
  const ready = list.filter((c) => c.status === "DONE").length;

  if (isPending || !session) return null;

  const displayName = session.user.name?.trim() || session.user.email.split("@")[0];
  const firstName = displayName.split(" ")[0];
  const initial = firstName.charAt(0).toUpperCase();

  return (
    <div className="relative min-h-screen text-slate-100">
      {/* ambient light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[520px]"
        style={{
          background:
            "radial-gradient(ellipse 55% 70% at 25% 0%, rgba(16,185,129,.18), transparent 70%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-screen max-w-[1600px]">
        {/* sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col border-r border-white/[0.07] bg-[#070b0a]/90 px-4 py-6 lg:flex">
          <div className="px-2">
            <Logo href="/dashboard" />
          </div>

          <nav className="mt-9">
            <div className="flex items-center gap-3 border-l-2 border-emerald-400 bg-emerald-400/[0.06] py-2 pl-3 pr-3 text-sm font-medium text-white">
              <Icon d={I_HOME} size={16} /> Overview
            </div>
          </nav>

          <div className="mt-9 min-h-0 flex-1 overflow-y-auto">
            <p className="font-code flex items-center justify-between px-3 text-[11px] uppercase tracking-wider text-[#6b7c76]">
              <span>Maps</span>
              <span>{canvases ? list.length : "-"}</span>
            </p>
            <div className="mt-2 space-y-0.5">
              {list.length === 0 ? (
                <p className="px-3 py-2 text-sm text-[#6b7c76]">Nothing yet</p>
              ) : (
                list.map((c) => (
                  <Link
                    key={c.id}
                    href={`/canvas/${c.id}`}
                    className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-[#9fb0aa] transition hover:bg-white/[0.05] hover:text-white"
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass(c.status)}`} />
                    <span className="truncate">{c.title}</span>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-white/[0.07] pt-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-emerald-400 text-sm font-semibold text-[#04130d]">{initial}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-200">{displayName}</p>
              <p className="truncate text-xs text-[#6b7c76]">{session.user.email}</p>
            </div>
            <button onClick={signOut} title="Sign out" aria-label="Sign out" className="rounded-md p-2 text-slate-400 transition hover:bg-white/[0.07] hover:text-white">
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
              <button onClick={signOut} className="whitespace-nowrap rounded-md border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:bg-white/[0.05] hover:text-white lg:hidden">
                Sign out
              </button>
              <button
                onClick={openNew}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-4 py-2.5 text-sm font-medium transition ${solid}`}
              >
                <Icon d={I_PLUS} size={16} />
                <span className="sm:hidden">New map</span>
                <span className="hidden sm:inline">New knowledge map</span>
              </button>
            </div>
          </header>

          {/* hero */}
          <section className="pb-8 pt-6">
            <h1 className="text-3xl font-medium leading-tight tracking-[-0.03em] text-white sm:text-4xl">
              Welcome back,{" "}
              <span className="font-display text-[1.08em] font-normal italic text-emerald-300">{firstName}</span>
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#8a9a94]">
              {canvases === null ? (
                "Loading your maps..."
              ) : list.length === 0 ? (
                "No maps yet. Start with a file or some pasted notes."
              ) : (
                <>
                  <span className="font-code text-white">{list.length}</span> {list.length === 1 ? "map" : "maps"} and{" "}
                  <span className="font-code text-white">{totalConcepts}</span> {totalConcepts === 1 ? "concept" : "concepts"} so far
                  {processing > 0 ? (
                    <>
                      , <span className="font-code text-amber-300">{processing}</span> still being built.
                    </>
                  ) : ready === list.length ? (
                    ", all ready to explore."
                  ) : (
                    "."
                  )}
                </>
              )}
            </p>
          </section>

          {/* library */}
          <section id="canvases" className="scroll-mt-6 border-t border-white/[0.08] pt-8">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-medium tracking-tight text-white">
                Your maps {canvases && <span className="font-code ml-2 text-sm font-normal text-[#6b7c76]">{list.length}</span>}
              </h2>
              {list.length > 0 && (
                <div className="group relative w-full sm:w-72">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7c76] transition group-focus-within:text-emerald-300">
                    <Icon d={I_SEARCH} size={16} />
                  </span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search maps"
                    className="w-full rounded-md border border-white/10 bg-[#0a0f0e] py-2.5 pl-10 pr-3.5 text-sm text-white outline-none transition placeholder:text-[#6b7c76] focus:border-emerald-400/60 focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              )}
            </div>

            {canvases === null ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[270px] animate-pulse rounded-lg border border-white/[0.08] bg-white/[0.02]" />
                ))}
              </div>
            ) : list.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/15 px-6 py-14">
                <h3 className="font-display text-4xl text-white">No maps yet.</h3>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#8a9a94]">Create your first map from notes, or from a PDF, DOCX or text file.</p>
                <button onClick={openNew} className={`mt-6 rounded-md px-5 py-2.5 text-sm font-medium transition ${solid}`}>
                  Create your first map
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <p className="rounded-lg border border-white/[0.08] p-10 text-center text-sm text-[#8a9a94]">No maps match &ldquo;{search}&rdquo;.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {!search && (
                  <button
                    onClick={openNew}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setTileDrag(true);
                    }}
                    onDragLeave={() => setTileDrag(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setTileDrag(false);
                      setTab("file");
                      pickFile(e.dataTransfer.files?.[0]);
                      setOpen(true);
                    }}
                    className={`group flex min-h-[290px] flex-col justify-between rounded-lg border border-dashed p-5 text-left transition ${
                      tileDrag ? "border-emerald-400/70 bg-emerald-400/10" : "border-white/15 hover:border-emerald-400/50 hover:bg-emerald-400/[0.04]"
                    }`}
                  >
                    <span className="grid h-11 w-11 place-items-center rounded-md border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                      <Icon d={I_UPLOAD} size={20} />
                    </span>
                    <span>
                      <span className="block text-base font-medium text-white">New map</span>
                      <span className="mt-1.5 block max-w-[16rem] text-sm leading-relaxed text-[#8a9a94]">
                        Upload a file or paste your notes.
                        <span className="hidden lg:inline"> You can also drop a file right here.</span>
                      </span>
                      <span className="font-code mt-4 block text-xs text-[#6b7c76]">.pdf &nbsp; .docx &nbsp; .txt &nbsp; .md</span>
                    </span>
                  </button>
                )}
                {filtered.map((c) => (
                  <article
                    key={c.id}
                    className="group relative rounded-lg border border-white/[0.09] bg-gradient-to-b from-emerald-400/[0.04] to-[#0a0f0e] transition hover:border-emerald-400/40 hover:shadow-[0_24px_60px_-34px_rgba(16,185,129,.55)]"
                  >
                    <Link href={`/canvas/${c.id}`} className="block p-4">
                      <div className="relative h-40 overflow-hidden rounded-md border border-white/[0.06] bg-[#070a09] bg-[radial-gradient(rgba(255,255,255,.07)_1px,transparent_1px)] bg-[length:14px_14px]">
                        <MapPreview title={c.title} nodes={c.nodes} count={Number(c.nodeCount) || 0} status={c.status} />
                      </div>
                      <h3 className="mt-4 truncate text-base font-medium text-white">{c.title}</h3>
                      <p className="font-code mt-1 text-xs text-[#6b7c76]">
                        {new Date(c.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                        {" · "}
                        {c.nodeCount} {Number(c.nodeCount) === 1 ? "concept" : "concepts"}
                      </p>
                      <div className="mt-4 flex items-center justify-between">
                        <StatusPill status={c.status} />
                        <span className="text-sm text-[#8a9a94] transition group-hover:text-emerald-300">
                          Open <span aria-hidden="true">→</span>
                        </span>
                      </div>
                    </Link>
                    {/* sits over the preview, anchored to the top-right corner of the padded preview */}
                    <button
                      onClick={() => setPendingDelete(c)}
                      aria-label={`Delete ${c.title}`}
                      className="absolute right-6 top-6 z-10 grid h-8 w-8 place-items-center rounded-md border border-white/10 bg-[#090e0d] text-slate-300 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Icon d={I_TRASH} size={15} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      {open && (
        <div className="animate-fade-up fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <div
            className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-lg border border-white/[0.12] bg-[#0a100e] p-6 shadow-2xl sm:p-7"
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
              className="mt-1.5 w-full rounded-md border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/10"
            />

            {/* source switch */}
            <div className="relative mt-5 grid grid-cols-2 rounded-md border border-white/10 bg-white/[0.03] p-1" role="tablist">
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-md border border-emerald-400/40 bg-emerald-400/15 transition-transform duration-300 ease-out"
                style={{ transform: tab === "file" ? "translateX(100%)" : "translateX(0)" }}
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
                  className="h-52 w-full resize-y rounded-md border border-white/10 bg-white/[0.04] px-3.5 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/10"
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
                        <p role="alert" className="animate-fade-up mt-3 flex items-start gap-2.5 rounded-md border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200">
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
                  <div className="rounded-md border border-violet-400/30 bg-violet-500/[0.07] p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.06] text-violet-300">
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
                    className={`flex h-52 cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-6 text-center transition ${
                      dragging ? "border-violet-400/70 bg-violet-500/10" : "border-white/15 bg-white/[0.02] hover:border-violet-400/40 hover:bg-violet-500/[0.05]"
                    }`}
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-md border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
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
              <p role="alert" className="animate-fade-up mt-4 rounded-md border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-300">{error}</p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setOpen(false)} className="rounded-md border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5">Cancel</button>
              <button
                onClick={create}
                disabled={busy}
                className={`rounded-md px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 ${solid}`}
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