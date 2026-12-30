"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import Logo from "@/components/Logo";
import ThemeButton from "@/components/ThemeButton";
import Icon from "@/components/Icon";
import Constellation from "@/components/Constellation";
import { sampleNotes } from "@/components/sampleNotes";
import "./login.css";

function MapPreview() {
  const [selected, setSelected] = useState(0);
  const note = sampleNotes[selected];
  return (
    <aside className="auth-preview" aria-label="Computer Networks sample">
      <div className="auth-sample-title">
        <Icon name="branch" size={18} /> Computer Networks
      </div>
      <Constellation inspect={setSelected} selected={selected} />
      <div className="auth-caption">
        <div aria-live="polite">
          <h2>{note.label}</h2>
          <p>{note.excerpt}</p>
        </div>
        <Link
          href="/#demo"
          className="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline"
        >
          Explore the sample map <Icon name="upRight" />
        </Link>
      </div>
    </aside>
  );
}

const STRENGTH = [
  { label: "Too short", color: "#fb7185" },
  { label: "Weak", color: "#fb923c" },
  { label: "Fair", color: "#fbbf24" },
  { label: "Good", color: "var(--violet)" },
  { label: "Strong", color: "var(--blue)" },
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

const I_MAIL = "M4 6h16v12H4zM4 7l8 6 8-6";
const I_LOCK = "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z";
const I_USER = "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6";
const I_EYE = "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z";
const I_EYE_OFF =
  "M3 3l18 18M10.6 6.2A9.7 9.7 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 6.8C3.8 8.6 2 12 2 12s4 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 004.2 4.2";

type Step =
  | { kind: "form" }
  | { kind: "verify"; email: string; reason: "signup" | "unverified" }
  | { kind: "forgot" }
  | { kind: "reset"; email: string };

function otpError(err: { code?: string; message?: string }) {
  switch (err.code) {
    case "INVALID_OTP":
      return "That code is not right. Check it and try again.";
    case "OTP_EXPIRED":
      return "That code has expired. Request a new one.";
    case "TOO_MANY_ATTEMPTS":
      return "Too many wrong attempts. Request a new code.";
    default:
      return err.message ?? "Something went wrong. Please try again.";
  }
}

function OtpInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        disabled={disabled}
        aria-label="6-digit code"
        className="absolute inset-0 h-full w-full cursor-text opacity-0"
      />
      <div className="flex justify-between gap-2" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && i === Math.min(value.length, 5);
          return (
            <div
              key={i}
              className={`grid h-14 flex-1 place-items-center rounded-lg border text-xl font-semibold text-ink transition ${
                active ? "border-brand/70 bg-paper ring-4 ring-brand/10" : "border-rule bg-paper"
              }`}
            >
              {value[i] ?? ""}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AuthForm() {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const params = useSearchParams();
  const [mode, setMode] = useState<"signin" | "signup">(params.get("mode") === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [step, setStep] = useState<Step>({ kind: "form" });
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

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
        });
        if (err) setError(err.message ?? "Could not create the account");
        else {
          setCode("");
          setCooldown(30);
          setStep({ kind: "verify", email: mail, reason: "signup" });
        }
      } else {
        const { error: err } = await authClient.signIn.email({ email: mail, password });
        if (err) {
          if (err.status === 403) {
            setCode("");
            setCooldown(30);
            setStep({ kind: "verify", email: mail, reason: "unverified" });
          } else setError(err.message ?? "Invalid email or password");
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

  async function verifyCode(value: string) {
    if (step.kind !== "verify" || busy) return;
    setBusy(true);
    setError("");
    setInfo("");
    try {
      const { data, error: err } = await authClient.emailOtp.verifyEmail({ email: step.email, otp: value });
      if (err) {
        setError(otpError(err));
        setCode("");
        return;
      }
      if (data?.token) {
        router.replace("/dashboard");
        return;
      }
      setStep({ kind: "form" });
      setMode("signin");
      setPassword("");
      setInfo("Email verified. You can sign in now.");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    if (cooldown > 0) return;
    if (step.kind !== "verify" && step.kind !== "reset") return;
    setError("");
    setInfo("");
    const { error: err } =
      step.kind === "reset"
        ? await authClient.emailOtp.requestPasswordReset({ email: step.email })
        : await authClient.emailOtp.sendVerificationOtp({ email: step.email, type: "email-verification" });
    if (err) return setError(otpError(err));
    setCode("");
    setCooldown(30);
    setInfo("A new code is on its way.");
  }

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    const mail = email.trim();
    if (!mail) return setError("Enter your email");
    setBusy(true);
    try {
      const { error: err } = await authClient.emailOtp.requestPasswordReset({ email: mail });
      if (err) setError(otpError(err));
      else {
        setCode("");
        setNewPassword("");
        setCooldown(30);
        setStep({ kind: "reset", email: mail });
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function doReset(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind !== "reset") return;
    setError("");
    if (code.length !== 6) return setError("Enter the 6-digit code from your email");
    if (newPassword.length < 8) return setError("Password must be at least 8 characters");
    setBusy(true);
    try {
      const { error: err } = await authClient.emailOtp.resetPassword({
        email: step.email,
        otp: code,
        password: newPassword,
      });
      if (err) setError(otpError(err));
      else {
        setStep({ kind: "form" });
        setMode("signin");
        setPassword("");
        setCode("");
        setNewPassword("");
        setInfo("Password updated. Sign in with your new password.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function backToSignIn() {
    setStep({ kind: "form" });
    setMode("signin");
    setCode("");
    setError("");
    setInfo("");
  }

  function switchMode(next: "signin" | "signup") {
    if (next === mode) return;
    setMode(next);
    setPassword("");
    router.replace(next === "signup" ? "/login?mode=signup" : "/login", { scroll: false });
    setShow(false);
    setError("");
    setInfo("");
  }

  const signup = mode === "signup";
  const score = strengthOf(signup ? password : newPassword);
  const field =
    "w-full rounded-lg border border-rule bg-paper py-3 pl-11 pr-3.5 text-sm text-ink transition placeholder:text-subtle focus:border-brand/60 focus:bg-paper focus:ring-4 focus:ring-brand/10";
  const iconBox =
    "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-subtle transition group-focus-within:text-brand";

  return (
    <main className="auth-shell">
      <div className="auth-form">
        <header>
          <Logo />
          <ThemeButton />
        </header>
        <section className="auth-fields min-w-0 wrap-anywhere">
          {step.kind === "verify" ? (
            <div className="relative text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-tint text-brand">
                <Ico d={I_MAIL} size={28} />
              </div>
              <h1 className="mt-6 font-display text-[32px] leading-tight tracking-tight text-ink">
                Enter your code
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-subtle">
                {step.reason === "unverified"
                  ? "Your email is not verified yet. We sent a fresh 6-digit code to "
                  : "We sent a 6-digit code to "}
                <span className="font-medium text-ink">{step.email}</span>. It expires in 10 minutes.
              </p>
              <div className="mt-6">
                <OtpInput
                  value={code}
                  disabled={busy}
                  onChange={(v) => {
                    setCode(v);
                    if (v.length === 6) verifyCode(v);
                  }}
                />
              </div>
              {info && (
                <p
                  role="status"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-brand/20 bg-brand/10 px-3.5 py-2.5 text-left text-sm text-brand"
                >
                  <span aria-hidden="true">✓</span> {info}
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-left text-sm text-danger"
                >
                  <span aria-hidden="true">!</span> {error}
                </p>
              )}
              <button
                onClick={() => verifyCode(code)}
                disabled={busy || code.length !== 6}
                className="mt-6 w-full rounded-lg px-4 py-3 text-sm font-semibold text-ink transition hover:opacity-90 disabled:opacity-60"
                style={{ background: "var(--brand)", color: "var(--on-brand)" }}
              >
                {busy ? "Verifying..." : "Verify email"}
              </button>
              <button
                onClick={resendCode}
                disabled={cooldown > 0}
                className="mt-3 w-full rounded-lg border border-rule px-4 py-2.5 text-sm text-ink transition hover:bg-tint disabled:opacity-60"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
              <button onClick={backToSignIn} className="mt-4 text-sm text-brand transition hover:text-brand">
                Back to sign in
              </button>
            </div>
          ) : step.kind === "forgot" ? (
            <form onSubmit={sendReset} className="relative" noValidate>
              <h1 className="font-display text-[32px] leading-tight tracking-tight text-ink">
                Reset your password
              </h1>
              <p className="mt-1.5 text-sm text-subtle">Enter your email and we will send you a 6-digit code.</p>
              <label htmlFor="reset-email" className="mt-6 block text-sm font-medium text-subtle">
                Email
              </label>
              <div className="group relative mt-1.5">
                <span className={iconBox}>
                  <Ico d={I_MAIL} />
                </span>
                <input
                  id="reset-email"
                  className={field}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  autoFocus
                />
              </div>
              {error && (
                <p
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-danger"
                >
                  <span aria-hidden="true">!</span> {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="mt-6 w-full rounded-lg px-4 py-3 text-sm font-semibold text-ink transition hover:opacity-90 disabled:opacity-70"
                style={{ background: "var(--brand)", color: "var(--on-brand)" }}
              >
                {busy ? "Sending..." : "Send reset code"}
              </button>
              <button
                type="button"
                onClick={backToSignIn}
                className="mt-5 block w-full text-center text-sm text-brand transition hover:text-brand"
              >
                Back to sign in
              </button>
            </form>
          ) : step.kind === "reset" ? (
            <form onSubmit={doReset} className="relative" noValidate>
              <h1 className="font-display text-[32px] leading-tight tracking-tight text-ink">
                Choose a new password
              </h1>
              <p className="mt-1.5 text-sm text-subtle">
                If an account exists for <span className="font-medium text-ink">{step.email}</span>, we sent it a
                6-digit code. It expires in 10 minutes.
              </p>
              <label className="mt-6 block text-sm font-medium text-subtle">Code</label>
              <div className="mt-1.5">
                <OtpInput value={code} onChange={setCode} disabled={busy} />
              </div>
              <label htmlFor="new-password" className="mt-5 block text-sm font-medium text-subtle">
                New password
              </label>
              <div className="group relative mt-1.5">
                <span className={iconBox}>
                  <Ico d={I_LOCK} />
                </span>
                <input
                  id="new-password"
                  className={`${field} pr-11`}
                  type={show ? "text" : "password"}
                  value={newPassword}
                  maxLength={64}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-subtle transition hover:bg-tint hover:text-ink"
                >
                  <Ico d={show ? I_EYE_OFF : I_EYE} size={17} />
                </button>
              </div>
              {newPassword && (
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="flex flex-1 gap-1.5">
                    {[1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className="h-1 flex-1 rounded-full transition-colors duration-300"
                        style={{ background: i <= score ? STRENGTH[score].color : "var(--rule)" }}
                      />
                    ))}
                  </div>
                  <span className="w-16 text-right text-xs" style={{ color: STRENGTH[score].color }}>
                    {STRENGTH[score].label}
                  </span>
                </div>
              )}
              {info && (
                <p
                  role="status"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-brand/20 bg-brand/10 px-3.5 py-2.5 text-sm text-brand"
                >
                  <span aria-hidden="true">✓</span> {info}
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-danger"
                >
                  <span aria-hidden="true">!</span> {error}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="mt-6 w-full rounded-lg px-4 py-3 text-sm font-semibold text-ink transition hover:opacity-90 disabled:opacity-70"
                style={{ background: "var(--brand)", color: "var(--on-brand)" }}
              >
                {busy ? "Updating..." : "Update password"}
              </button>
              <button
                type="button"
                onClick={resendCode}
                disabled={cooldown > 0}
                className="mt-3 w-full rounded-lg border border-rule px-4 py-2.5 text-sm text-ink transition hover:bg-tint disabled:opacity-60"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                onClick={backToSignIn}
                className="mt-4 block w-full text-center text-sm text-brand transition hover:text-brand"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={submit} className="relative" noValidate>
              <div className="auth-switch" role="group" aria-label="Account options">
                <button type="button" aria-pressed={!signup} disabled={busy} onClick={() => switchMode("signin")}>
                  Sign in
                </button>
                <button type="button" aria-pressed={signup} disabled={busy} onClick={() => switchMode("signup")}>
                  Register
                </button>
              </div>
              <div key={mode} className="mb-3">
                <h1>
                  {signup ? "Create your account" : "Welcome back"}
                  <span className="text-brand">.</span>
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-subtle">
                  {signup
                    ? "We’ll email you a six-digit code to verify your address."
                    : "Sign in to continue working on your maps."}
                </p>
              </div>

              {/* name (collapses in sign-in mode) */}
              <div
                className={`grid transition-[grid-template-rows] duration-300 ease-out ${signup ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div className="overflow-hidden" inert={!signup} aria-hidden={!signup}>
                  <label htmlFor="name" className="mt-5 block text-sm font-medium text-subtle">
                    Name
                  </label>
                  <div className="group relative mt-1.5">
                    <span className={iconBox}>
                      <Ico d={I_USER} />
                    </span>
                    <input
                      id="name"
                      disabled={!signup}
                      className={field}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                    />
                  </div>
                </div>
              </div>

              <label htmlFor="email" className="mt-5 block text-sm font-medium text-subtle">
                Email
              </label>
              <div className="group relative mt-1.5">
                <span className={iconBox}>
                  <Ico d={I_MAIL} />
                </span>
                <input
                  id="email"
                  className={field}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
              </div>

              <div className="mt-5 flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-subtle">
                  Password
                </label>
                {!signup && (
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setInfo("");
                      setStep({ kind: "forgot" });
                    }}
                    className="mb-2 text-[13px] text-brand hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="group relative mt-1.5">
                <span className={iconBox}>
                  <Ico d={I_LOCK} />
                </span>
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
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-subtle transition hover:bg-tint hover:text-ink"
                >
                  <Ico d={show ? I_EYE_OFF : I_EYE} size={17} />
                </button>
              </div>

              {/* strength meter (sign-up only) */}
              <div
                className={`grid transition-[grid-template-rows] duration-300 ease-out ${signup && password ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div className="overflow-hidden" aria-hidden={!(signup && password)}>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex flex-1 gap-1.5">
                      {[1, 2, 3, 4].map((i) => (
                        <span
                          key={i}
                          className="h-1 flex-1 rounded-full transition-colors duration-300"
                          style={{ background: i <= score ? STRENGTH[score].color : "var(--rule)" }}
                        />
                      ))}
                    </div>
                    <span className="w-16 text-right text-xs" style={{ color: STRENGTH[score].color }}>
                      {STRENGTH[score].label}
                    </span>
                  </div>
                </div>
              </div>

              {info && (
                <p
                  role="status"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-brand/20 bg-brand/10 px-3.5 py-2.5 text-sm text-brand"
                >
                  <span aria-hidden="true">✓</span> {info}
                </p>
              )}
              {error && (
                <p
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-danger"
                >
                  <span aria-hidden="true">!</span> {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="group mt-6 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold text-ink transition hover:opacity-90 disabled:opacity-70"
                style={{ background: "var(--brand)", color: "var(--on-brand)" }}
              >
                {busy ? (
                  <>
                    <svg
                      className="animate-spin"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
                      <path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Please wait...
                  </>
                ) : (
                  <>
                    {signup ? "Create account" : "Sign in"}
                    <span className="transition group-hover:translate-x-0.5" aria-hidden="true">
                      →
                    </span>
                  </>
                )}
              </button>
            </form>
          )}
        </section>
      </div>
      <MapPreview />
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
