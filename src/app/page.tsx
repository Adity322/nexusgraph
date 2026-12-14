import Link from "next/link";
import type { Metadata } from "next";
import LandingNav from "@/components/LandingNav";
import Logo from "@/components/Logo";
import InteractiveMap from "@/components/InteractiveMap";
import { FaqArt, NetArt, StepArt } from "@/components/Illustrations";
import UseCaseCard from "@/components/UseCaseCard";

export const metadata: Metadata = {
  title: "NexusGraph — Turn notes into knowledge maps",
  description:
    "Paste notes or upload a PDF, Word or text file. NexusGraph uses AI to extract concepts, merge duplicates and build a map you can search and explore.",
};

// Fixed on purpose: Cache Components disallows new Date() in a server component.
const YEAR = 2026;

const muted = "text-[#8a9a94]";
const rule = "border-t border-white/[0.08]";
const primary =
  "inline-flex items-center justify-center rounded-md bg-emerald-400 px-5 py-3 text-sm font-medium text-[#04130d] shadow-[0_8px_30px_-10px_rgba(52,211,153,.7)] transition hover:bg-emerald-300";
const textLink = "text-sm text-[#cbd8d3] underline decoration-white/25 underline-offset-4 transition hover:text-white hover:decoration-emerald-300";

const STEPS = [
  { n: "01", title: "Drop in your notes", body: "Paste text or upload a PDF, DOCX, TXT or Markdown file. Every upload gets its own canvas." },
  { n: "02", title: "The concepts get extracted", body: "Gemini reads the material and builds a hierarchy of ideas. Embeddings merge the duplicates so the map stays clean." },
  { n: "03", title: "Explore and search", body: "Pan and zoom, click any concept, or search in plain language and follow the path to the answer." },
] as const;

const STACK = [
  { k: "Extraction", v: "Gemini" },
  { k: "Embeddings", v: "768 dimensions, stored with pgvector" },
  { k: "Jobs", v: "BullMQ on Redis, 3 automatic retries" },
  { k: "Formats", v: "PDF, DOCX, TXT, Markdown, pasted text" },
  { k: "Accounts", v: "Verified email, one private space per user" },
];

const FEATURES = [
  { title: "Bring any document", body: "PDF, Word, plain text or Markdown, or just paste your notes in and let NexusGraph do the structuring.", icon: "M7 3h7l5 5v13H7zM14 3v5h5" },
  { title: "A real hierarchy", body: "Concepts sit under their parents, the way you would outline a topic, not as a pile of loose keywords.", icon: "M12 4v5M12 9H6v4M12 9h6v4M6 13v3M18 13v3" },
  { title: "Duplicates merge themselves", body: "Vector similarity spots the same idea written two ways and folds it into one node.", icon: "M9 9h10v10H9zM5 15V5h10" },
  { title: "Search by meaning", body: "Matching concepts and the path leading to them stay lit while the rest of the map fades back.", icon: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" },
  { title: "Processing you can watch", body: "Extraction runs in a background queue with retries, and the canvas status updates as it goes.", icon: "M13 3L5 14h6l-1 7 8-11h-6z" },
  { title: "Yours to edit", body: "Rename or delete any concept, or a whole canvas, whenever you like. Only you can open your maps.", icon: "M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" },
];

const USES = [
  { title: "Students", image: "/images/students.jpg", alt: "A student studying with notes and a laptop", body: "Turn lecture notes and textbook chapters into a revision map you can search the night before an exam." },
  { title: "Researchers", image: "/images/researchers.jpg", alt: "A researcher reading papers at a desk", body: "See the structure of a dense paper at a glance, then jump straight to the idea you need." },
  { title: "Self-learners", image: "/images/self-learners.jpg", alt: "A notebook and coffee on a desk at home", body: "Make sense of articles, docs and meeting notes by seeing how the ideas connect instead of re-reading them." },
];

const FAQ = [
  { q: "What can I upload?", a: "PDF, DOCX, TXT and Markdown files, or paste text directly. Very large files are trimmed to the first ~40,000 characters, and scanned (image-only) PDFs are not supported yet." },
  { q: "How are duplicate concepts avoided?", a: "Every concept becomes an embedding. If a new one is almost identical in meaning to an existing one, they are merged into a single node instead of creating a copy." },
  { q: "Can I edit the map afterwards?", a: "Yes. Rename or delete concepts on your canvas, and delete a whole canvas whenever you like." },
  { q: "Is my data private?", a: "Canvases are tied to your account and you need a verified email to sign in, so only you can open your own maps." },
  { q: "What if extraction fails?", a: "Jobs are retried automatically with backoff. If one still fails, the canvas is marked as failed so you know to try again." },
];

/* soft emerald light that falls from the top edge of a section */
function Cast() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-emerald-400/[0.07] to-transparent" />;
}

export default function Landing() {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[#e6efec]">
      {/* hero light + decorative network (sits behind everything) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[900px] overflow-hidden">
        <div
          className="absolute left-1/2 top-[-300px] h-[700px] w-[1200px] -translate-x-1/2"
          style={{ background: "radial-gradient(closest-side, rgba(16,185,129,.24), rgba(16,185,129,.07) 55%, transparent)" }}
        />
        <div
          className="absolute -right-10 top-16 hidden h-[560px] w-[670px] opacity-80 lg:block"
          style={{ maskImage: "linear-gradient(to left, #000 38%, transparent 90%)", WebkitMaskImage: "linear-gradient(to left, #000 38%, transparent 90%)" }}
        >
          <NetArt className="h-full w-full" />
        </div>
      </div>

      <LandingNav />

      {/* hero */}
      <section className="mx-auto max-w-6xl px-6 pb-24 pt-16 md:pt-24">
        <h1 className="max-w-5xl text-5xl font-medium leading-[1.02] tracking-[-0.035em] text-white sm:text-6xl lg:text-[4.5rem]">
          Turn messy notes into a map you can{" "}
          <span className="font-display text-[1.08em] font-normal italic tracking-normal text-emerald-300">actually explore</span>.
        </h1>

        <p className={`mt-9 max-w-xl text-lg leading-relaxed ${muted}`}>
          Paste your notes or upload a document. NexusGraph pulls out the concepts, merges the duplicates and lays everything out as a map you can search.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/login" className={primary}>
            Start mapping
          </Link>
          <a href="#how" className={textLink}>
            See how it works
          </a>
        </div>
        <p className="font-code mt-6 text-xs text-[#6b7c76]">.pdf &nbsp; .docx &nbsp; .txt &nbsp; .md &nbsp; or just paste</p>

        <div className="mt-14 rounded-lg shadow-[0_50px_120px_-40px_rgba(16,185,129,.45)] ring-1 ring-emerald-400/15">
          <InteractiveMap auto />
        </div>
      </section>

      {/* how it works */}
      <section id="how" className={`relative scroll-mt-16 ${rule}`}>
        <Cast />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-6 py-24 md:grid-cols-[1fr_2.2fr]">
          <div>
            <h2 className="text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">From a wall of text to a map.</h2>
            <p className={`mt-4 max-w-xs ${muted}`}>Three steps, and nothing to set up first.</p>
          </div>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.n} className={`grid grid-cols-[3rem_1fr] items-center gap-x-4 gap-y-5 py-7 first:pt-0 sm:grid-cols-[3rem_1fr_11rem] ${rule} first:border-t-0`}>
                <span className="font-code self-start pt-1 text-sm text-emerald-300">{s.n}</span>
                <div>
                  <h3 className="text-xl font-medium text-white">{s.title}</h3>
                  <p className={`mt-2 max-w-lg leading-relaxed ${muted}`}>{s.body}</p>
                </div>
                <StepArt n={(i + 1) as 1 | 2 | 3} className="col-start-2 w-44 sm:col-start-3" />
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* under the hood */}
      <section className={rule}>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 md:grid-cols-[1fr_2.2fr]">
          <div>
            <h2 className="text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">Under the hood.</h2>
            <p className={`mt-4 max-w-xs ${muted}`}>What actually runs when you upload a file.</p>
          </div>
          <dl className="font-code rounded-lg border border-white/[0.08] bg-emerald-400/[0.03] px-5 py-2 text-sm">
            {STACK.map((r) => (
              <div key={r.k} className={`grid grid-cols-[8rem_1fr] gap-4 py-4 sm:grid-cols-[10rem_1fr] ${rule} first:border-t-0`}>
                <dt className="text-[#6b7c76]">{r.k}</dt>
                <dd className="text-emerald-100/90">{r.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* features */}
      <section id="features" className={`relative scroll-mt-16 ${rule}`}>
        <Cast />
        <div className="relative mx-auto max-w-6xl px-6 py-24">
          <h2 className="max-w-xl text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">Built to help you understand, not just store.</h2>
          <div className="mt-14 grid gap-x-14 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className={`flex gap-4 py-7 ${rule}`}>
                <svg className="mt-0.5 shrink-0 text-emerald-300" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={f.icon} />
                </svg>
                <div>
                  <h3 className="text-lg font-medium text-white">{f.title}</h3>
                  <p className={`mt-2 max-w-md leading-relaxed ${muted}`}>{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* demo */}
      <section id="preview" className={`relative scroll-mt-16 ${rule}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-1/2 h-[520px] w-[820px] -translate-y-1/2"
          style={{ background: "radial-gradient(closest-side, rgba(16,185,129,.14), transparent)" }}
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">
              Ask in your own words. <span className="font-display text-[1.08em] font-normal italic text-emerald-300">Follow the path.</span>
            </h2>
            <p className={`mt-5 leading-relaxed ${muted}`}>
              Search matches meaning, so &ldquo;how do models learn?&rdquo; finds Neural Networks and Deep Learning even though neither phrase is in your query. The route from the root to each match stays lit while everything else fades back.
            </p>
            <p className="font-code mt-5 text-xs text-[#6b7c76]">click an example search on the right</p>
            <Link href="/login" className={`${textLink} mt-6 inline-block`}>
              Try it with your own notes
            </Link>
          </div>
          <InteractiveMap initial={1} />
        </div>
      </section>

      {/* use cases */}
      <section className={rule}>
        <div className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="max-w-xl text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">For anyone with more notes than time.</h2>
          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {USES.map((u) => (
              <UseCaseCard key={u.title} title={u.title} body={u.body} src={u.image} alt={u.alt} />
            ))}
          </div>
        </div>
      </section>

      {/* faq */}
      <section id="faq" className={`relative scroll-mt-16 ${rule}`}>
        <Cast />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-6 py-24 md:grid-cols-[1fr_1.6fr]">
          <div className="md:sticky md:top-24 md:self-start">
            <h2 className="text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">Questions.</h2>
            <p className={`mt-4 max-w-xs ${muted}`}>The things people ask before they upload their first file.</p>
            <FaqArt className="mt-8 w-full max-w-sm" />
          </div>
          <div>
            {FAQ.map((f) => (
              <div key={f.q} className={`py-6 first:pt-0 ${rule} first:border-t-0`}>
                <h3 className="text-lg font-medium text-white">{f.q}</h3>
                <p className={`mt-2 max-w-xl leading-relaxed ${muted}`}>{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* closing */}
      <section className={`relative overflow-hidden ${rule}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-[-260px] mx-auto h-[520px] w-[1000px] max-w-full"
          style={{ background: "radial-gradient(closest-side, rgba(16,185,129,.28), transparent)" }}
        />
        <NetArt className="pointer-events-none absolute -right-16 top-1/2 hidden h-[460px] w-[550px] -translate-y-1/2 opacity-60 lg:block" />
        <div className="relative mx-auto max-w-6xl px-6 py-28">
          <h2 className="font-display max-w-5xl text-5xl leading-[1.05] text-white sm:text-6xl lg:text-[4.5rem]">Your notes already have a shape.</h2>
          <p className={`mt-6 max-w-md text-lg ${muted}`}>Upload one file and see it. Takes under a minute.</p>
          <Link href="/login" className={`${primary} mt-9`}>
            Start mapping
          </Link>
        </div>
      </section>

      <footer className={`relative ${rule}`}>
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 py-8 text-sm text-[#6b7c76] md:flex-row md:items-center">
          <Logo />
          <nav className="flex items-center gap-6">
            <a href="#how" className="transition hover:text-white">How it works</a>
            <a href="#features" className="transition hover:text-white">Features</a>
            <a href="#faq" className="transition hover:text-white">FAQ</a>
            </nav>
          <p>&copy; {YEAR} NexusGraph · Built by Aditya Kumar Singh</p>
        </div>
      </footer>
    </div>
  );
}