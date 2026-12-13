import Link from "next/link";
import type { Metadata } from "next";
import LandingNav from "@/components/LandingNav";
import Logo from "@/components/Logo";
import Reveal from "@/components/Reveal";
import InteractiveMap from "@/components/InteractiveMap";

export const metadata: Metadata = {
  title: "NexusGraph — Turn notes into knowledge maps",
  description:
    "Paste notes or upload a PDF, Word or text file. NexusGraph uses AI to extract concepts, merge duplicates and build a map you can search and explore.",
};

const grad = { background: "linear-gradient(135deg,#7c5cff,#5b8cff)" };
const gradText = {
  background: "linear-gradient(90deg,#a78bfa,#38bdf8)",
  WebkitBackgroundClip: "text" as const,
  color: "transparent",
};

// Fixed on purpose: Cache Components disallows new Date() in a server component.
const YEAR = 2026;

const TECH = ["Next.js", "PostgreSQL", "pgvector", "Prisma", "BullMQ", "Redis", "Gemini", "Zod", "TypeScript", "React Flow"];

const STATS = [
  { value: "4", label: "file formats supported" },
  { value: "768-d", label: "semantic embeddings per concept" },
  { value: "3×", label: "automatic retries on failure" },
  { value: "1", label: "dedicated canvas per upload" },
];

const STEPS = [
  { n: "01", title: "Drop in your notes", body: "Paste text or upload a PDF, DOCX, TXT or Markdown file. Each upload gets its own canvas.", icon: "M12 16V4M7 9l5-5 5 5M5 20h14" },
  { n: "02", title: "AI extracts the concepts", body: "Gemini reads your material and builds a hierarchy of concepts. Embeddings merge duplicates so the map stays clean.", icon: "M12 3l2.2 5.3L20 9l-4.4 3.8L17 18.5 12 15.6 7 18.5l1.4-5.7L4 9l5.8-.7z" },
  { n: "03", title: "Explore and search", body: "Pan and zoom the map, click any concept, or search in plain language and watch the path to the answer light up.", icon: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" },
];

const FEATURES = [
  { title: "Bring any document", body: "PDF, Word, plain text or Markdown. Or just paste your notes straight in and let NexusGraph do the structuring.", icon: "M7 3h7l5 5v13H7zM14 3v5h5", span: "lg:col-span-2" },
  { title: "Hierarchical concept tree", body: "Concepts are organised under their parents, the way you would outline a topic.", icon: "M12 4v5M12 9H6v4M12 9h6v4M6 13v3M18 13v3", span: "" },
  { title: "Smart de-duplication", body: "Vector similarity recognises the same idea and merges it into a single node.", icon: "M9 9h10v10H9zM5 15V5h10", span: "" },
  { title: "Semantic search", body: "Search by meaning, not exact words. Matching concepts and the path leading to them are highlighted while the rest fades back.", icon: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4", span: "lg:col-span-2" },
  { title: "Live processing", body: "Extraction runs in a background queue with retries, and your canvas status updates as it goes.", icon: "M13 3L5 14h6l-1 7 8-11h-6z", span: "" },
  { title: "Private by account", body: "Sign in with a verified email. Your canvases belong to you and nobody else, and you can rename or delete any concept at any time.", icon: "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z", span: "lg:col-span-2" },
];

const USES = [
  { title: "Students", body: "Turn lecture notes and textbook chapters into a revision map you can search the night before an exam.", icon: "M3 9l9-5 9 5-9 5zM7 12v4c0 1 2 3 5 3s5-2 5-3v-4" },
  { title: "Researchers", body: "Get the structure of a dense paper at a glance, then jump straight to the idea you need.", icon: "M9 3h6M10 3v6l-5 9a2 2 0 001.8 3h10.4a2 2 0 001.8-3l-5-9V3" },
  { title: "Self-learners", body: "Make sense of articles, docs and meeting notes by seeing how the ideas connect instead of re-reading them.", icon: "M4 5a2 2 0 012-2h12v16H6a2 2 0 00-2 2zM8 7h6M8 11h6" },
];

const FAQ = [
  { q: "What can I upload?", a: "PDF, DOCX, TXT and Markdown files, or you can paste text directly. Very large files are trimmed to the first ~40,000 characters, and scanned (image-only) PDFs are not supported yet." },
  { q: "How does it avoid duplicate concepts?", a: "Every concept is turned into an embedding. If a new concept is almost identical in meaning to an existing one, they are merged into a single node instead of creating a copy." },
  { q: "Can I edit the map afterwards?", a: "Yes. You can rename or delete concepts on your canvas, and delete a whole canvas whenever you like." },
  { q: "Is my data private?", a: "Canvases are tied to your account and you need a verified email to sign in, so only you can open your own maps." },
  { q: "What happens if extraction fails?", a: "Jobs are retried automatically with backoff. If it still fails, the canvas is marked as failed so you know to try again." },
];

function Icon({ d, size = 20 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <Reveal>
      <p className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">{eyebrow}</p>
      <h2 className="mx-auto mt-3 max-w-2xl text-center text-3xl font-semibold tracking-tight text-white sm:text-4xl">{title}</h2>
    </Reveal>
  );
}

export default function Landing() {
  const marquee = [...TECH, ...TECH];

  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* ambient background */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px] overflow-hidden" aria-hidden="true">
        <div className="bg-grid absolute inset-0" />
        <div className="animate-aurora absolute -left-24 top-10 h-72 w-72 rounded-full bg-violet-600/30 blur-[110px]" />
        <div className="animate-aurora-slow absolute -right-16 top-24 h-72 w-72 rounded-full bg-sky-500/20 blur-[110px]" />
      </div>

      <LandingNav />

      {/* hero */}
      <section className="relative mx-auto max-w-6xl px-6 pb-16 pt-16 text-center md:pt-24">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            AI-powered semantic knowledge graph
          </span>
        </Reveal>
        <Reveal delay={80}>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">
            Turn messy notes into a map you can <span style={gradText}>actually explore</span>.
          </h1>
        </Reveal>
        <Reveal delay={160}>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Paste your notes or upload a document. NexusGraph pulls out the concepts, merges the duplicates and lays everything out as an interactive map.
          </p>
        </Reveal>
        <Reveal delay={240}>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/login" className="group w-full rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_-6px_rgba(124,92,255,.7)] transition hover:-translate-y-0.5 hover:brightness-110 sm:w-auto" style={grad}>
              Get started free <span className="inline-block transition group-hover:translate-x-0.5">→</span>
            </Link>
            <a href="#how" className="w-full rounded-xl border border-white/10 bg-white/[0.02] px-6 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white sm:w-auto">
              See how it works
            </a>
          </div>
          <p className="mt-4 text-xs text-slate-500">PDF · DOCX · TXT · Markdown · or just paste</p>
        </Reveal>

        <Reveal delay={320} className="mx-auto mt-14 max-w-4xl">
          <div className="relative">
            <div className="pointer-events-none absolute -inset-x-12 -inset-y-8 -z-10 rounded-[3rem] opacity-70 blur-3xl" style={{ background: "radial-gradient(closest-side, rgba(124,92,255,.28), transparent)" }} />
            <div className="animate-float">
              <InteractiveMap auto />
            </div>
          </div>
        </Reveal>
      </section>

      {/* tech strip */}
      <section className="relative mx-auto max-w-5xl px-6 pb-4">
        <p className="text-center text-xs uppercase tracking-[0.2em] text-slate-500">Built with</p>
        <div className="mask-fade-x mt-5 overflow-hidden">
          <div className="animate-marquee flex w-max gap-3">
            {marquee.map((t, i) => (
              <span key={i} className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-sm text-slate-400">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* stats */}
      <section className="relative mx-auto max-w-5xl px-6 py-16">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-4">
          {STATS.map((s, i) => (
            <Reveal key={s.label} delay={i * 70} className="bg-[#0a0c13] px-6 py-7 text-center">
              <div className="text-3xl font-semibold tracking-tight" style={gradText}>{s.value}</div>
              <div className="mt-1.5 text-xs leading-snug text-slate-400">{s.label}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <SectionHead eyebrow="How it works" title="From a wall of text to a clear map in three steps" />
        <div className="relative mt-14 grid gap-5 md:grid-cols-3">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-[34px] hidden h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent md:block" aria-hidden="true" />
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 110}>
              <div className="relative h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition hover:border-white/20 hover:bg-white/[0.05]">
                <div className="grid h-11 w-11 place-items-center rounded-xl text-white shadow-lg" style={{ background: "linear-gradient(135deg,#7c5cff,#38bdf8)" }}>
                  <Icon d={s.icon} />
                </div>
                <span className="mt-5 block text-xs font-semibold tracking-widest" style={gradText}>STEP {s.n}</span>
                <h3 className="mt-1 text-lg font-semibold text-white">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* features (bento) */}
      <section id="features" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <SectionHead eyebrow="Features" title="Built to help you understand, not just store" />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 90} className={f.span}>
              <div className="group relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-400/40 hover:bg-white/[0.05]">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/0 blur-2xl transition duration-500 group-hover:bg-violet-500/25" />
                <div className="relative grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-violet-300 transition group-hover:border-violet-400/40 group-hover:text-violet-200">
                  <Icon d={f.icon} />
                </div>
                <h3 className="relative mt-4 text-base font-semibold text-white">{f.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* interactive demo */}
      <section id="preview" className="relative mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Semantic search</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Ask in your own words. Follow the path.</h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              Search matches meaning, so &ldquo;how do models learn?&rdquo; finds Neural Networks and Deep Learning even though those words are not in your query. The route from the root to each match stays lit while everything else fades back.
            </p>
            <p className="mt-3 text-sm text-slate-500">Go on, click one of the example searches.</p>
            <Link href="/login" className="mt-7 inline-block rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:brightness-110" style={grad}>
              Try it with your notes
            </Link>
          </Reveal>
          <Reveal delay={120}>
            <InteractiveMap initial={1} />
          </Reveal>
        </div>
      </section>

      {/* use cases */}
      <section className="relative mx-auto max-w-6xl px-6 py-20">
        <SectionHead eyebrow="Who it is for" title="Anyone who has more notes than time" />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {USES.map((u, i) => (
            <Reveal key={u.title} delay={i * 100}>
              <div className="h-full rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-6">
                <div className="text-sky-300"><Icon d={u.icon} size={24} /></div>
                <h3 className="mt-4 text-lg font-semibold text-white">{u.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{u.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="relative mx-auto max-w-3xl scroll-mt-20 px-6 py-20">
        <SectionHead eyebrow="FAQ" title="Questions, answered" />
        <div className="mt-12 space-y-3">
          {FAQ.map((f, i) => (
            <Reveal key={f.q} delay={i * 60}>
              <details className="group rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition open:border-violet-400/30 open:bg-white/[0.05]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-medium text-white [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/15 text-slate-400 transition group-open:rotate-45 group-open:text-white">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* final cta */}
      <section className="relative mx-auto max-w-4xl px-6 pb-24 pt-10">
        <Reveal>
          <div className="gborder relative overflow-hidden rounded-3xl p-10 text-center sm:p-16" style={{ background: "linear-gradient(135deg, rgba(124,92,255,.18), rgba(56,189,248,.08))" }}>
            <div className="animate-aurora pointer-events-none absolute -top-20 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-violet-500/30 blur-[90px]" aria-hidden="true" />
            <h2 className="relative text-3xl font-semibold tracking-tight text-white sm:text-4xl">Ready to see your notes differently?</h2>
            <p className="relative mx-auto mt-3 max-w-lg text-slate-400">Create your first canvas in under a minute.</p>
            <Link href="/login" className="relative mt-8 inline-block rounded-xl px-7 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_-6px_rgba(124,92,255,.7)] transition hover:-translate-y-0.5 hover:brightness-110" style={grad}>
              Get started free →
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="relative border-t border-white/5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 px-6 py-8 text-sm text-slate-500 md:flex-row">
          <Logo />
          <nav className="flex items-center gap-6">
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#faq" className="transition hover:text-white">FAQ</a>
            <a href="https://github.com/Adity322/nexusgraph" target="_blank" rel="noopener noreferrer" className="transition hover:text-white">GitHub</a>
          </nav>
          <p>&copy; {YEAR} NexusGraph. Built by Aditya Kumar Singh.</p>
        </div>
      </footer>
    </div>
  );
}