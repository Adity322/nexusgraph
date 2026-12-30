"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Logo from "@/components/Logo";
import ThemeButton from "@/components/ThemeButton";
import Glyph from "@/components/Icon";
import StatusPill from "@/components/StatusPill";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast from "@/components/Toast";
import { useToast } from "@/lib/useToast";
import { authClient } from "@/lib/auth-client";
import { MAX_CHARS, MAX_FILE_BYTES } from "@/lib/limits";

type PreviewNode = { id: string; label: string; parentId: string | null };
type Canvas = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  nodeCount: number;
  nodes?: PreviewNode[];
};

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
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
function MapPreview({
  title,
  nodes,
  count,
  status,
}: {
  title: string;
  nodes?: PreviewNode[];
  count: number;
  status: string;
}) {
  if (!nodes || nodes.length === 0) {
    const building = status === "PENDING" || status === "PROCESSING";
    return (
      <div className="grid h-full place-items-center text-xs text-subtle">
        {building ? (
          <span className="animate-pulse">building the map...</span>
        ) : count > 0 ? (
          `${count} concepts`
        ) : (
          "no concepts"
        )}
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

  const W = 250,
    H = 146,
    pad = 10;
  const rootW = Math.min(188, Math.max(96, rootLabel.length * 6.8 + 30));
  const cell = (W - 2 * pad) / Math.max(top.length, 1);
  const pw = Math.min(100, cell - 6);
  const rootY = top.length ? 12 : H / 2 - 14;
  const l1Y = 62,
    l2Y = 100;
  const font = { fontFamily: "var(--font-geist-sans), system-ui, sans-serif" };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Preview of ${title}`}
    >
      {top.map((n, i) => {
        const cx = pad + cell * (i + 0.5);
        const sub = subOf(n);
        return (
          <g key={n.id} style={{ color: ["var(--blue)", "var(--violet)", "var(--gold)"][i] }}>
            <path
              d={`M${W / 2} ${rootY + 24} C${W / 2} ${l1Y - 14},${cx} ${l1Y - 14},${cx} ${l1Y}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            />
            {sub.length > 0 && (
              <path
                d={`M${cx} ${l1Y + 22} V${l2Y + (sub.length - 1) * 14 + 4}`}
                stroke="currentColor"
                strokeWidth="1"
              />
            )}
            <rect x={cx - pw / 2} y={l1Y} width={pw} height="22" rx="6" fill="var(--panel)" stroke="currentColor" />
            <text x={cx} y={l1Y + 14.5} textAnchor="middle" fontSize="10" fill="currentColor" style={font}>
              {short(n.label, Math.floor((pw - 12) / 5.5))}
            </text>
            {sub.map((c, j) => {
              const w = Math.min(pw - 6, Math.max(22, c.label.length * 3.6));
              return (
                <rect
                  key={c.id}
                  x={cx - w / 2}
                  y={l2Y + j * 14}
                  width={w}
                  height="8"
                  rx="3"
                  fill="var(--panel)"
                  stroke="currentColor"
                  strokeWidth=".8"
                />
              );
            })}
          </g>
        );
      })}
      <rect x={(W - rootW) / 2} y={rootY} width={rootW} height="24" rx="7" fill="var(--root)" />
      <text
        x={W / 2}
        y={rootY + 15.5}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="var(--on-brand)"
        style={font}
      >
        {short(rootLabel, Math.floor((rootW - 18) / 6.6))}
      </text>
      {more > 0 && (
        <text
          x={W - 8}
          y={H - 6}
          textAnchor="end"
          fontSize="8"
          fill="var(--subtle)"
          style={{ fontFamily: "var(--font-geist-mono), monospace" }}
        >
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
  const [loadError, setLoadError] = useState(false);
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
      if (!r.ok) throw new Error("Load failed");
      const j = await r.json();
      setLoadError(false);
      setCanvases(Array.isArray(j.canvases) ? j.canvases : []);
    } catch {
      setLoadError(true);
    }
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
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
      if (e.key === "Escape" && !busy) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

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
          }),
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
      setError(
        e instanceof Error && e.message !== "failed" ? e.message : "Something went wrong. Please try again.",
      );
      setBusy(false);
    }
  }

  function pickFile(f: File | undefined | null) {
    if (!f) return;
    setFile(null);
    setFileChars(null);
    setError("");
    if (!/\.(pdf|docx|txt|md)$/i.test(f.name)) return setError("Unsupported file type. Use PDF, DOCX, TXT or MD.");
    if (f.size > MAX_FILE_BYTES) return setError("File is larger than 5 MB");
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
    // plain-text files can be counted right here; PDF and DOCX are counted on the server
    if (/\.(txt|md)$/i.test(f.name))
      f.text()
        .then((t) => setFileChars(t.trim().length))
        .catch(() => {});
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

  const [view, setView] = useState<"grid" | "list">("grid");
  const [starredOnly, setStarredOnly] = useState(false);
  const [stars, setStars] = useState<string[]>([]);
  const starKey = session ? "ng-stars:" + session.user.id : null;

  useEffect(() => {
    if (!starKey) return;
    function read() {
      try {
        const ids: unknown = JSON.parse(localStorage.getItem(starKey!) || "[]");
        setStars(Array.isArray(ids) ? ids.filter((i) => typeof i === "string") : []);
      } catch {
        /* Storage may be disabled. */
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [starKey]);

  function toggleStar(id: string) {
    const next = stars.includes(id) ? stars.filter((i) => i !== id) : [...stars, id];
    setStars(next);
    try {
      if (starKey) localStorage.setItem(starKey, JSON.stringify(next));
    } catch {
      show("Stars will only last until you reload this page.");
    }
  }

  const list = canvases ?? [];
  const filtered = list.filter(
    (c) => (!starredOnly || stars.includes(c.id)) && c.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  if (isPending || !session) return <p className="m-auto p-6 text-sm text-subtle">Opening your maps…</p>;
  const displayName = session.user.name?.trim() || session.user.email.split("@")[0];

  return (
    <div
      className="min-h-screen"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        if (!open) setTileDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) setTileDrag(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setTileDrag(false);
        if (open) return;
        if (e.dataTransfer.files[0]) {
          openNew();
          setTab("file");
          pickFile(e.dataTransfer.files[0]);
        }
      }}
    >
      <header
        inert={open || !!pendingDelete}
        className="flex min-h-17 items-center gap-2 border-b border-rule bg-panel px-4 sm:px-8 lg:fixed lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:items-stretch lg:gap-0 lg:border-r lg:border-b-0 lg:px-5 lg:py-6"
      >
        <Logo />
        <nav aria-label="Map shortcuts" className="mt-12 hidden min-h-0 flex-1 flex-col lg:flex">
          <span className="flex items-center gap-3 rounded-lg bg-tint px-3 py-2.5 text-sm font-medium text-brand">
            <Glyph name="grid" />
            My maps
          </span>
          <Link
            href="/#demo"
            className="mt-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-subtle hover:bg-paper hover:text-ink"
          >
            <Glyph name="branch" />
            Sample map
            <Glyph name="upRight" size={14} />
          </Link>
          {list.length > 0 && (
            <>
              <h2 className="mt-9 mb-3 px-3 font-mono text-[11px] tracking-widest text-subtle uppercase">
                Quick access
              </h2>
              <div className="overflow-y-auto">
                {list.slice(0, 10).map((c) => (
                  <Link
                    key={c.id}
                    title={c.title}
                    href={`/canvas/${c.id}`}
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-subtle hover:bg-paper hover:text-ink"
                  >
                    {stars.includes(c.id) ? (
                      <span className="text-caution">
                        <Glyph name="star" filled size={14} />
                      </span>
                    ) : (
                      <Glyph name="file" size={14} />
                    )}
                    <span className="truncate">{c.title}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-1 lg:mt-5 lg:ml-0 lg:border-t lg:border-rule lg:pt-4">
          <span className="mr-auto hidden truncate text-sm sm:block">{displayName}</span>
          <ThemeButton />
          <button onClick={signOut} className="icon-button" aria-label="Sign out" title="Sign out">
            <Icon d={I_LOGOUT} />
          </button>
        </div>
      </header>
      <main inert={open || !!pendingDelete} className="px-4 pt-9 pb-20 sm:px-8 sm:pt-14 lg:ml-60 xl:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate text-[32px] leading-tight font-medium tracking-[-.05em] md:text-[42px]">
                <span className="md:hidden">My maps</span>
                <span className="hidden md:inline">
                  Welcome back, <em className="accent-type text-[1.12em]">{displayName.split(/\s+/)[0]}</em>
                </span>
              </h1>
              {canvases && list.length > 0 && (
                <p className="mt-2 hidden text-sm text-subtle md:block">
                  {list.length} {list.length === 1 ? "map" : "maps"} ·{" "}
                  {list.reduce((n, c) => n + c.nodeCount, 0).toLocaleString()} concepts
                </p>
              )}
            </div>
            <button onClick={openNew} className="primary">
              <Glyph name="plus" />
              New map
            </button>
          </div>
          <div className="mt-7 mb-6 flex flex-wrap items-center gap-3 border-b border-rule pb-4">
            <div className="flex gap-4 text-sm sm:gap-6">
              <button
                className={starredOnly ? "text-subtle" : "font-semibold text-brand"}
                aria-pressed={!starredOnly}
                onClick={() => setStarredOnly(false)}
              >
                All maps <span className="ml-1 text-xs text-subtle">{canvases?.length}</span>
              </button>
              <button
                className={starredOnly ? "font-semibold text-brand" : "text-subtle"}
                aria-pressed={starredOnly}
                onClick={() => setStarredOnly(true)}
              >
                Starred
              </button>
            </div>
            <label className="find-field order-last w-full sm:order-none sm:ml-auto sm:w-60">
              <Glyph name="search" />
              <input
                aria-label="Search maps"
                type="search"
                placeholder="Search maps"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="ml-auto flex gap-1 sm:ml-0">
              {(["grid", "list"] as const).map((v) => (
                <button
                  className="icon-button"
                  key={v}
                  aria-label={v + " view"}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  <Glyph name={v} />
                </button>
              ))}
            </div>
          </div>
          {loadError && (
            <p className="mb-4 text-sm text-danger" role="alert">
              Couldn’t load your maps.{" "}
              <button className="underline" onClick={load}>
                Retry
              </button>
            </p>
          )}
          {!canvases ? (
            !loadError && <p className="text-subtle">Loading maps…</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-rule bg-panel px-5 py-16 text-center">
              <h2 className="font-display text-3xl">
                {search.trim() ? "No matching maps" : starredOnly ? "No starred maps yet" : "Start with your notes"}
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-subtle">
                {search.trim()
                  ? "Try a different map title."
                  : starredOnly
                    ? "Click the star on a map to keep it here on this device."
                    : "Drop a document here or choose New map to paste text. PDF, DOCX, TXT and Markdown are supported."}
              </p>
              {!list.length && (
                <Link
                  className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-brand"
                  href="/#demo"
                >
                  Explore the sample map <Glyph name="right" />
                </Link>
              )}
            </div>
          ) : (
            <div
              className={
                view === "grid"
                  ? "grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
                  : "divide-y divide-rule border-b border-rule"
              }
            >
              {filtered.map((c) => {
                const starred = stars.includes(c.id);
                return (
                  <article
                    key={c.id}
                    className={
                      view === "grid"
                        ? "overflow-hidden rounded-xl border border-rule bg-panel transition hover:border-brand"
                        : "flex items-center gap-2 py-3"
                    }
                  >
                    <Link
                      href={`/canvas/${c.id}`}
                      className={view === "grid" ? "block p-4 pb-1" : "flex min-w-0 flex-1 items-center gap-4"}
                    >
                      <div
                        className={
                          view === "grid"
                            ? "dot-paper mb-4 h-44 rounded-lg border border-rule"
                            : "dot-paper hidden h-15 w-24 shrink-0 rounded-md border border-rule sm:block"
                        }
                      >
                        <MapPreview title={c.title} nodes={c.nodes} count={c.nodeCount} status={c.status} />
                      </div>
                      <div className="min-w-0">
                        <h2
                          className="truncate text-[17px] font-semibold tracking-tight hover:text-brand"
                          title={c.title}
                        >
                          {c.title}
                        </h2>
                        <p className="mt-1 text-xs text-subtle">
                          {c.nodeCount} {c.nodeCount === 1 ? "concept" : "concepts"} ·{" "}
                          {new Date(c.createdAt).toLocaleDateString(undefined, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                        {view === "list" && (
                          <div className="mt-1 sm:hidden">
                            <StatusPill status={c.status} />
                          </div>
                        )}
                      </div>
                    </Link>
                    <div
                      className={
                        view === "grid" ? "flex items-center gap-1 px-3 pt-2 pb-2" : "flex items-center gap-1"
                      }
                    >
                      <div className={view === "grid" ? "mr-auto pl-1" : "mr-3 hidden sm:block"}>
                        <StatusPill status={c.status} />
                      </div>
                      <button
                        className="icon-button"
                        onClick={() => toggleStar(c.id)}
                        aria-pressed={starred}
                        aria-label={"Star " + c.title}
                        title="Star on this device"
                      >
                        <Glyph name="star" filled={starred} />
                      </button>
                      <button
                        className="icon-button hover:text-danger!"
                        onClick={() => setPendingDelete(c)}
                        aria-label={"Delete " + c.title}
                        title="Delete map"
                      >
                        <Icon d={I_TRASH} size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {list.length > 0 && (
            <p className="mt-6 text-xs text-subtle">
              {starredOnly
                ? "Stars are saved on this device."
                : "Drop a file anywhere on this page to create a map."}
            </p>
          )}
        </div>
      </main>
      {tileDrag && !open && (
        <div className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-xl border-2 border-dashed border-brand bg-panel/95 text-lg text-brand">
          Drop a file to create a map
        </div>
      )}
      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
          onClick={() => !busy && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New knowledge map"
            className="relative max-h-[92dvh] min-w-0 w-full max-w-xl overflow-y-auto rounded-lg border border-rule bg-panel p-4 shadow-lg sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => !busy && setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-lg text-subtle transition hover:bg-rule hover:text-ink"
            >
              <Icon d={I_CLOSE} size={16} />
            </button>
            <h2 className="pr-8 text-xl font-semibold tracking-tight text-ink">New knowledge map</h2>
            <p className="mt-1 text-sm text-subtle">Add your material and we will turn it into a concept map.</p>

            <label
              htmlFor="map-name"
              className="mt-6 block text-xs font-medium uppercase tracking-wide text-subtle"
            >
              Name
            </label>
            <input
              autoFocus
              maxLength={200}
              id="map-name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Machine Learning foundations"
              className="mt-1.5 w-full rounded-md border border-rule bg-paper px-3.5 py-3 text-sm text-ink transition placeholder:text-subtle focus:border-brand/60 focus:ring-4 focus:ring-brand/10"
            />

            {/* source switch */}
            <div
              className="relative mt-5 grid grid-cols-2 rounded-md border border-rule bg-paper p-1"
              role="tablist"
            >
              <span
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-md border border-brand/40 bg-tint transition-transform duration-300 ease-out"
                style={{ transform: tab === "file" ? "translateX(100%)" : "translateX(0)" }}
                aria-hidden="true"
              />
              {(
                [
                  ["text", "Paste text", I_TEXT],
                  ["file", "Upload file", I_UPLOAD],
                ] as const
              ).map(([k, label, ico]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => {
                    setTab(k);
                    setError("");
                  }}
                  className={`relative z-10 flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition-colors ${tab === k ? "text-ink" : "text-subtle hover:text-ink"}`}
                >
                  <Icon d={ico} size={15} /> {label}
                </button>
              ))}
            </div>

            {tab === "text" ? (
              <div className="mt-4">
                <textarea
                  aria-label="Notes"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Paste your notes here (at least 20 characters)..."
                  className="h-52 w-full resize-y rounded-md border border-rule bg-paper px-3.5 py-3 text-sm leading-6 text-ink transition placeholder:text-subtle focus:border-brand/60 focus:ring-4 focus:ring-brand/10"
                />
                {(() => {
                  const len = text.length;
                  const over = len > MAX_CHARS;
                  const near = len >= MAX_CHARS * 0.9;
                  const tone = over ? "#fb7185" : near ? "#fbbf24" : "var(--brand)";
                  return (
                    <>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-rule">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{ width: `${Math.min(100, (len / MAX_CHARS) * 100)}%`, background: tone }}
                          />
                        </div>
                        <span
                          className="text-xs tabular-nums"
                          style={{ color: over || near ? tone : "var(--subtle)" }}
                        >
                          {len.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                        </span>
                      </div>
                      {over && (
                        <p
                          role="alert"
                          className="mt-3 flex items-start gap-2.5 rounded-md border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-caution"
                        >
                          <span className="mt-0.5 shrink-0">
                            <Icon d={I_WARN} size={16} />
                          </span>
                          <span>
                            {(len - MAX_CHARS).toLocaleString()} characters over the limit. Only the first{" "}
                            {MAX_CHARS.toLocaleString()} characters will be used.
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
                  <div className="rounded-md border border-brand/30 bg-brand/[0.07] p-4">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-rule bg-paper text-brand">
                        <Icon d={I_FILE} size={20} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                        <p className="mt-0.5 text-xs text-subtle">
                          {file.name.split(".").pop()?.toUpperCase()} ·{" "}
                          {file.size >= 1048576
                            ? `${(file.size / 1048576).toFixed(1)} MB`
                            : `${Math.max(1, Math.round(file.size / 1024))} KB`}
                          {fileChars !== null && <> · {fileChars.toLocaleString()} characters</>}
                        </p>
                      </div>
                      <label className="cursor-pointer rounded-lg border border-rule px-3 py-1.5 text-xs text-ink transition hover:bg-tint">
                        Replace
                        <input type="file" accept=".pdf,.docx,.txt,.md" onChange={onFile} className="sr-only" />
                      </label>
                      <button
                        onClick={() => {
                          setFile(null);
                          setFileChars(null);
                        }}
                        aria-label="Remove file"
                        className="grid h-8 w-8 place-items-center rounded-lg text-subtle transition hover:bg-rule hover:text-ink"
                      >
                        <Icon d={I_CLOSE} size={15} />
                      </button>
                    </div>
                    {fileChars !== null && fileChars > MAX_CHARS && (
                      <p
                        role="alert"
                        className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-sm text-caution"
                      >
                        <span className="mt-0.5 shrink-0">
                          <Icon d={I_WARN} size={16} />
                        </span>
                        <span>
                          This file is {(fileChars - MAX_CHARS).toLocaleString()} characters over the limit. Only
                          the first {MAX_CHARS.toLocaleString()} will be used.
                        </span>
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
                    className={`flex h-52 focus-within:outline-2 cursor-pointer flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed px-6 text-center transition ${
                      dragging
                        ? "border-brand/70 bg-brand/10"
                        : "border-rule bg-paper hover:border-brand/40 hover:bg-brand/[0.05]"
                    }`}
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-md border border-brand/30 bg-brand/10 text-brand">
                      <Icon d={I_UPLOAD} size={22} />
                    </span>
                    <span className="text-sm text-ink">
                      <span className="font-semibold text-brand">Click to browse</span> or drag a file here
                    </span>
                    <span className="flex flex-wrap items-center justify-center gap-1.5">
                      {["PDF", "DOCX", "TXT", "MD"].map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-rule bg-paper px-2 py-0.5 text-xs text-ink"
                        >
                          {t}
                        </span>
                      ))}
                      <span className="text-xs text-subtle">up to 5 MB</span>
                    </span>
                    <input type="file" accept=".pdf,.docx,.txt,.md" onChange={onFile} className="sr-only" />
                  </label>
                )}
                <p className="mt-2 text-xs text-subtle">
                  Only the first {MAX_CHARS.toLocaleString()} characters of a document are used. Scanned
                  (image-only) PDFs are not supported yet.
                </p>
              </div>
            )}

            <p className="mt-3 text-xs text-subtle">
              Text is processed by Google Gemini. Avoid uploading sensitive material.
            </p>
            {error && (
              <p
                role="alert"
                className="mt-4 rounded-md border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-danger"
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => !busy && setOpen(false)}
                className="rounded-md border border-rule px-4 py-2.5 text-sm text-ink transition hover:bg-tint"
              >
                Cancel
              </button>
              <button
                onClick={create}
                disabled={busy}
                className={`rounded-md px-5 py-2.5 text-sm font-medium transition disabled:opacity-60 bg-brand text-on-brand`}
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
