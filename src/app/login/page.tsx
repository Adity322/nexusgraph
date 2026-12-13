"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import Logo from "@/components/Logo";
import AuthGraph from "@/components/AuthGraph";

const grad = { background: "linear-gradient(135deg,#10b981,#14b8a6)" };

const HIGHLIGHTS = [
  { text: "Upload PDF, DOCX, TXT or Markdown", d: "M12 16V4M7 9l5-5 5 5M5 20h14" },
  { text: "Duplicate ideas merged by meaning", d: "M9 9h10v10H9zM5 15V5h10" },
  { text: "Search your maps in plain language", d: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" },
];

const STRENGTH = [
  { label: "Too short", color: "#fb7185" },
  { label: "Weak", color: "#fb923c" },
  { label: "Fair", color: "#fbbf24" },
  { label: "Good", color: "#22d3ee" },
  { label: "Strong", color: "#34d399" },
];

function strengthOf(pw: string) {
  if (pw.length < 8) return 0;
  let s = 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 14) s++;
  return Math.min(s, 4);
}

function Ico({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const I_MAIL = "M4 6h16v12H4zM4 7l8 6 8-6";
const I_LOCK = "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z";
const I_USER = "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6";
const I_EYE = "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z";
const I_EYE_OFF = "M3 3l18 18M10.6 6.2A9.7 9.7 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 6.8C3.8 8.6 2 12 2 12s4 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 004.2 4.2";

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: session } = authClient.useSession();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(params.get("verified") === "1" ? "Email verified. You can sign in now." : "");
  const [sent, setSent] = useState<{ email: string; reason: "signup" | "unverified" } | null>(null);
  const [resent, setResent] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const mail = email.trim();
    if (!mail || !password) return setError("Enter your email and password");
    if (mode === "signup") {
      if (!name.trim()) return setError("Enter your name");
      if (password.length < 8) return setError("Password must be at least 8 characters");
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error: err } = await authClient.signUp.email({
          name: name.trim(),
          email: mail,
          password,
          callbackURL: "/login?verified=1",
        });
        if (err) setError(err.message ?? "Could not create the account");
        else setSent({ email: mail, reason: "signup" });
      } else {
        const { error: err } = await authClient.signIn.email({ email: mail, password });
        if (err) {
          if (err.status === 403) setSent({ email: mail, reason: "unverified" });
          else setError(err.message ?? "Invalid email or password");
        } else {
          router.replace("/dashboard");
        }
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (!sent) return;
    await authClient.sendVerificationEmail({ email: sent.email, callbackURL: "/login?verified=1" });
    setResent(true);
  }

  function switchMode(next: "signin" | "signup") {
    if (next === mode) return;
    setMode(next);
    setError("");
    setInfo("");
  }

  function onMove(e: React.MouseEvent) {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  const signup = mode === "signup";
  const score = strengthOf(password);
  const field =
    "w-full rounded-xl border border-white/10 bg-white/[0.04] py-3 pl-11 pr-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400/60 focus:bg-white/[0.06] focus:ring-4 focus:ring-violet-500/10";
  const iconBox = "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 transition group-focus-within:text-violet-300";

  return (
    <main className="relative grid min-h-screen overflow-hidden lg:grid-cols-[1fr_1.1fr]">
      {/* mobile backdrop */}
      <AuthGraph className="pointer-events-none absolute inset-0 h-full w-full opacity-30 lg:hidden" />

      {/* form side */}
      <section className="relative z-10 flex flex-col px-4 py-6 sm:px-8">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{ background: "radial-gradient(ellipse 60% 45% at 50% 55%, rgba(16,185,129,.14), transparent 70%)" }}
          aria-hidden="true"
        />
        <div className="flex items-center justify-between">
          <div className="lg:hidden">
            <Logo />
          </div>
          <Link href="/" className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-sm text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white lg:ml-0">
            <span aria-hidden="true">←</span> Back to home
          </Link>
        </div>

        <div className="grid flex-1 place-items-center py-8">
          <div
            ref={cardRef}
            onMouseMove={onMove}
            className="gborder group/card relative w-full max-w-md overflow-hidden rounded-3xl bg-[#090e0d]/85 p-7 shadow-2xl backdrop-blur-xl sm:p-8"
          >
            {/* cursor spotlight */}
            <div
              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
              style={{ background: "radial-gradient(320px circle at var(--mx,50%) var(--my,0%), rgba(16,185,129,.14), transparent 70%)" }}
              aria-hidden="true"
            />

            {sent ? (
              <div className="animate-fade-up relative text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl text-white shadow-lg" style={{ background: "linear-gradient(135deg,#10b981,#22d3ee)" }}>
                  <Ico d={I_MAIL} size={28} />
                </div>
                <h1 className="mt-6 text-2xl font-semibold tracking-tight text-white">Check your inbox</h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-400">
                  {sent.reason === "unverified"
                    ? "Your email is not verified yet. We sent a fresh verification link to "
                    : "We sent a verification link to "}
                  <span className="font-medium text-slate-200">{sent.email}</span>. Click it, then sign in.
                </p>
                <button
                  onClick={resend}
                  disabled={resent}
                  className="mt-6 w-full rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 disabled:opacity-60"
                >
                  {resent ? "Link sent again ✓" : "Resend email"}
                </button>
                <button
                  onClick={() => {
                    setSent(null);
                    setMode("signin");
                    setResent(false);
                  }}
                  className="mt-4 text-sm text-violet-300 transition hover:text-violet-200"
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="relative" noValidate>
                {/* mode switch */}
                <div className="relative grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1" role="tablist">
                  <span
                    className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg shadow-lg transition-transform duration-300 ease-out"
                    style={{ ...grad, transform: signup ? "translateX(100%)" : "translateX(0)" }}
                    aria-hidden="true"
                  />
                  {(["signin", "signup"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      onClick={() => switchMode(m)}
                      className={`relative z-10 rounded-lg py-2 text-sm font-medium transition-colors ${mode === m ? "text-white" : "text-slate-400 hover:text-slate-200"}`}
                    >
                      {m === "signin" ? "Sign in" : "Create account"}
                    </button>
                  ))}
                </div>

                <div key={mode} className="animate-fade-up mt-7">
                  <h1 className="text-2xl font-semibold tracking-tight text-white">{signup ? "Start mapping your notes" : "Welcome back"}</h1>
                  <p className="mt-1.5 text-sm text-slate-400">
                    {signup ? "Create an account. We will email you a link to verify your address." : "Sign in to see your concept maps."}
                  </p>
                </div>

                {/* name (collapses in sign-in mode) */}
                <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${signup ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <div className="overflow-hidden" inert={!signup} aria-hidden={!signup}>
                    <label htmlFor="name" className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400">Name</label>
                    <div className="group relative mt-1.5">
                      <span className={iconBox}><Ico d={I_USER} /></span>
                      <input id="name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
                    </div>
                  </div>
                </div>

                <label htmlFor="email" className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400">Email</label>
                <div className="group relative mt-1.5">
                  <span className={iconBox}><Ico d={I_MAIL} /></span>
                  <input id="email" className={field} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                </div>

                <label htmlFor="password" className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400">Password</label>
                <div className="group relative mt-1.5">
                  <span className={iconBox}><Ico d={I_LOCK} /></span>
                  <input
                    id="password"
                    className={`${field} pr-11`}
                    type={show ? "text" : "password"}
                    value={password}
                    maxLength={64}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={signup ? "At least 8 characters" : "Your password"}
                    autoComplete={signup ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
                  >
                    <Ico d={show ? I_EYE_OFF : I_EYE} size={17} />
                  </button>
                </div>

                {/* strength meter (sign-up only) */}
                <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${signup && password ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <div className="overflow-hidden" aria-hidden={!(signup && password)}>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex flex-1 gap-1.5">
                        {[1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className="h-1 flex-1 rounded-full transition-colors duration-300"
                            style={{ background: i <= score ? STRENGTH[score].color : "rgba(255,255,255,.1)" }}
                          />
                        ))}
                      </div>
                      <span className="w-16 text-right text-xs" style={{ color: STRENGTH[score].color }}>{STRENGTH[score].label}</span>
                    </div>
                  </div>
                </div>

                {info && (
                  <p role="status" className="animate-fade-up mt-5 flex items-start gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3.5 py-2.5 text-sm text-emerald-300">
                    <span aria-hidden="true">✓</span> {info}
                  </p>
                )}
                {error && (
                  <p role="alert" className="animate-fade-up mt-5 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-300">
                    <span aria-hidden="true">!</span> {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="btn-shine group mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_30px_-8px_rgba(16,185,129,.8)] transition hover:-translate-y-0.5 hover:brightness-110 disabled:translate-y-0 disabled:opacity-70"
                  style={grad}
                >
                  {busy ? (
                    <>
                      <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                        <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                      Please wait...
                    </>
                  ) : (
                    <>
                      {signup ? "Create account" : "Sign in"}
                      <span className="transition group-hover:translate-x-0.5" aria-hidden="true">→</span>
                    </>
                  )}
                </button>

                <p className="mt-6 text-center text-sm text-slate-400">
                  {signup ? "Already have an account? " : "New here? "}
                  <button type="button" onClick={() => switchMode(signup ? "signin" : "signup")} className="font-medium text-violet-300 transition hover:text-violet-200">
                    {signup ? "Sign in" : "Create an account"}
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </section>
      {/* brand panel */}
      <aside className="relative hidden flex-col overflow-hidden border-l border-white/5 p-12 lg:flex">
        {/* ambient light */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 55% at 55% 32%, rgba(16,185,129,.12), transparent 70%)",
          }}
          aria-hidden="true"
        />
        <div className="relative z-10">
          <Logo />
        </div>
        {/* graph sits in its own area between logo and headline, so it is never cropped */}
        <div className="relative z-0 min-h-0 flex-1">
          <AuthGraph fit className="absolute inset-0 h-full w-full" />
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="text-4xl font-semibold leading-[1.1] tracking-tight text-white">
            Your notes, <span style={{ background: "linear-gradient(90deg,#34d399,#22d3ee)", WebkitBackgroundClip: "text", color: "transparent" }}>mapped</span>.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            Turn messy notes into a living knowledge graph you can explore, search and make sense of.
          </p>
          <ul className="mt-8 space-y-3.5">
            {HIGHLIGHTS.map((h) => (
              <li key={h.text} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-violet-300">
                  <Ico d={h.d} size={16} />
                </span>
                {h.text}
              </li>
            ))}
          </ul>
        </div>
      </aside>

    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <AuthForm />
    </Suspense>
  );
}