"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { StepArt } from "@/components/Illustrations";

type Step = { readonly n: string; readonly title: string; readonly body: string };

const muted = "text-[#8a9a94]";
const STATUS = ["Uploading", "Processing", "Ready"] as const;

function Check({ on }: { on: boolean }) {
  return (
    <span
      className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors duration-500 ${
        on ? "border-emerald-300 bg-emerald-300 text-[#04130d]" : "border-white/20 text-transparent"
      }`}
    >
      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 6.5l2.5 2.5 4.5-5.5" />
      </svg>
    </span>
  );
}

function SceneUpload({ on }: { on: boolean }) {
  return (
    <div className="space-y-3">
      <div className={`rounded-md border border-dashed px-4 py-5 text-center text-sm transition-colors duration-500 ${on ? "border-emerald-300/60 bg-emerald-400/[0.05] text-emerald-100" : "border-white/15 text-[#8a9a94]"}`}>
        Drop a file here
      </div>
      <div className="flex items-center gap-3 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-sm">
        <Check on={on} />
        <span className="text-white">cell-biology.pdf</span>
        <span className="font-code ml-auto text-xs text-[#6b7c76]">2.1 MB</span>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {["PDF", "DOCX", "TXT", "MD"].map((f) => (
          <span key={f} className={`font-code rounded border px-2 py-1 ${f === "PDF" ? "border-emerald-300/50 text-emerald-200" : "border-white/10 text-[#6b7c76]"}`}>
            {f}
          </span>
        ))}
      </div>
      <div className="space-y-2 rounded-md border border-white/[0.08] px-3 py-3">
        <p className="text-xs text-[#6b7c76]">Or paste your notes</p>
        {[92, 78, 60].map((w) => (
          <div key={w} className="h-1.5 rounded bg-white/[0.12]" style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="inline-flex rounded-md bg-emerald-400 px-4 py-2 text-sm font-medium text-[#04130d]">Create canvas</div>
    </div>
  );
}

function SceneExtract({ on }: { on: boolean }) {
  const rows = [
    { label: "Reading the document", meta: "14 pages" },
    { label: "Extracting concepts", meta: "24 found" },
    { label: "Merging duplicates", meta: "3 merged" },
    { label: "Building the hierarchy", meta: "4 levels" },
  ];
  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li
            key={r.label}
            style={{ transitionDelay: on ? `${i * 160}ms` : "0ms" }}
            className={`flex items-center gap-3 rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-sm transition duration-500 motion-reduce:transition-none ${on ? "translate-y-0 opacity-100" : "translate-y-2 opacity-30"}`}
          >
            <Check on={on} />
            <span className="text-white">{r.label}</span>
            <span className="font-code ml-auto text-xs text-emerald-200/80">{r.meta}</span>
          </li>
        ))}
      </ul>
      <StepArt n={2} className="w-full" />
    </div>
  );
}

function SceneExplore() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-md border border-emerald-300/40 bg-emerald-400/[0.04] px-3 py-2.5 text-sm text-white">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-emerald-300" aria-hidden="true">
          <path d="M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" />
        </svg>
        how does a cell make energy?
      </div>
      <StepArt n={3} className="w-full" />
      <p className="font-code text-xs text-emerald-200/80">Cell &rsaquo; Organelles &rsaquo; Mitochondria &rsaquo; ATP</p>
      <p className={`text-xs ${muted}`}>The matching path stays lit. Everything else fades back.</p>
    </div>
  );
}

export default function HowItWorks({ steps, heading, sub }: { steps: readonly Step[]; heading: ReactNode; sub: string }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const goTo = (i: number) => refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <div className="relative mx-auto grid max-w-6xl gap-10 px-6 py-24 md:grid-cols-[1fr_1.15fr] md:gap-16">
      <div>
        <h2 className="text-3xl font-medium leading-tight tracking-tight text-white sm:text-4xl">{heading}</h2>
        <p className={`mt-4 max-w-xs ${muted}`}>{sub}</p>

        <ol className="mt-12">
          {steps.map((s, i) => {
            const isOn = i === active;
            const done = i < active;
            return (
              <li
                key={s.n}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                data-i={i}
                className="relative pb-14 pl-12 last:pb-0 md:min-h-[46vh]"
              >
                {i < steps.length - 1 && (
                  <span aria-hidden="true" className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-px bg-white/10">
                    <span
                      className="block w-full origin-top bg-emerald-300 transition-transform duration-700 motion-reduce:transition-none"
                      style={{ height: "100%", transform: `scaleY(${done ? 1 : 0})` }}
                    />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Show step ${s.n}`}
                  className={`font-code absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full border text-xs transition-colors duration-500 ${
                    isOn
                      ? "border-emerald-300 bg-emerald-300 text-[#04130d]"
                      : done
                        ? "border-emerald-300/60 text-emerald-200"
                        : "border-white/15 bg-[#080d0b] text-[#6b7c76]"
                  }`}
                >
                  {s.n}
                </button>
                <div className={`transition-opacity duration-500 ${isOn ? "opacity-100" : "opacity-45"}`}>
                  <h3 className="pt-1 text-xl font-medium text-white">{s.title}</h3>
                  <p className={`mt-2 max-w-md leading-relaxed ${muted}`}>{s.body}</p>
                </div>
                <StepArt n={(i + 1) as 1 | 2 | 3} className="mt-6 w-44 md:hidden" />
              </li>
            );
          })}
        </ol>
      </div>

      <div className="hidden md:block">
        <div className="sticky top-24 overflow-hidden rounded-lg border border-white/[0.08] bg-[#0a1210] shadow-[0_40px_100px_-40px_rgba(16,185,129,.35)]">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3 text-sm">
            <span className="text-white">Cell biology notes</span>
            <span className="font-code flex items-center gap-2 text-xs text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              {STATUS[active]}
            </span>
          </div>
          <div className="relative h-[27rem] p-5" aria-live="polite">
            {[<SceneUpload key="a" on={active === 0} />, <SceneExtract key="b" on={active === 1} />, <SceneExplore key="c" />].map((scene, i) => (
              <div
                key={i}
                aria-hidden={active !== i}
                className={`absolute inset-0 overflow-hidden p-5 transition-opacity duration-500 motion-reduce:transition-none ${active === i ? "opacity-100" : "pointer-events-none opacity-0"}`}
              >
                {scene}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
