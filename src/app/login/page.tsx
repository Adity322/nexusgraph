"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";

function AuthForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { data: session } = authClient.useSession();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState(params.get("verified") === "1" ? "Email verified. You can sign in now." : "");
  const [sent, setSent] = useState<{ email: string; reason: "signup" | "unverified" } | null>(null);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (session) router.replace("/");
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
          router.replace("/");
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

  const input =
    "mt-1.5 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-violet-400/60";

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0d0f17]/90 p-7 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: "linear-gradient(135deg,#7c5cff,#38bdf8)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
              <circle cx="6" cy="12" r="2.2" />
              <circle cx="18" cy="6" r="2.2" />
              <circle cx="18" cy="18" r="2.2" />
              <path d="M8 11l8-4M8 13l8 4" />
            </svg>
          </div>
          <span className="text-lg font-semibold tracking-tight text-white">NexusGraph</span>
        </div>

        {sent ? (
          <div className="mt-6">
            <h1 className="text-xl font-semibold text-white">Check your inbox</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {sent.reason === "unverified"
                ? "Your email is not verified yet. We sent a fresh verification link to "
                : "We sent a verification link to "}
              <span className="text-slate-200">{sent.email}</span>. Click it, then sign in.
            </p>
            <button
              onClick={resend}
              disabled={resent}
              className="mt-5 rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5 disabled:opacity-60"
            >
              {resent ? "Link sent again" : "Resend email"}
            </button>
            <button
              onClick={() => {
                setSent(null);
                setMode("signin");
                setResent(false);
              }}
              className="mt-5 block text-sm text-violet-300 hover:text-violet-200"
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6">
            <h1 className="text-xl font-semibold text-white">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
            <p className="mt-1 text-sm text-slate-400">
              {mode === "signin" ? "Sign in to see your concept maps." : "We will email you a link to verify your address."}
            </p>

            {mode === "signup" && (
              <>
                <label className="mt-5 block text-xs font-medium uppercase tracking-wide text-slate-400">Name</label>
                <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
              </>
            )}

            <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-400">Email</label>
            <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />

            <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-400">Password</label>
            <input
              className={input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />

            {info && <p className="mt-4 text-sm text-emerald-300">{info}</p>}
            {error && <p className="mt-4 text-sm text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="mt-6 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              style={{ background: "linear-gradient(135deg,#7c5cff,#5b8cff)" }}
            >
              {busy ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
            </button>

            <p className="mt-5 text-center text-sm text-slate-400">
              {mode === "signin" ? "New here? " : "Already have an account? "}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError("");
                  setInfo("");
                }}
                className="text-violet-300 hover:text-violet-200"
              >
                {mode === "signin" ? "Create an account" : "Sign in"}
              </button>
            </p>
          </form>
        )}
      </div>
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