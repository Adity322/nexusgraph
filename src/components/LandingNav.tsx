"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import Logo from "@/components/Logo";

const grad = { background: "linear-gradient(135deg,#10b981,#14b8a6)" };
const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Demo" },
  { href: "#faq", label: "FAQ" },
];

export default function LandingNav() {
  const { data: session } = authClient.useSession();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-xl transition-colors duration-300 ${
        scrolled || menu ? "border-white/10 bg-[#06090a]/85" : "border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Logo />

        <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {session ? (
            <Link href="/dashboard" className="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:brightness-110" style={grad}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:text-white sm:inline-block">
                Sign in
              </Link>
              <Link href="/login" className="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:brightness-110" style={grad}>
                Get started
              </Link>
            </>
          )}
          <button
            onClick={() => setMenu((m) => !m)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-slate-300 transition hover:bg-white/5 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menu && (
        <nav className="border-t border-white/5 px-6 pb-5 pt-3 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setMenu(false)} className="block rounded-lg px-2 py-3 text-base text-slate-300 hover:bg-white/5 hover:text-white">
              {l.label}
            </a>
          ))}
          {!session && (
            <Link href="/login" onClick={() => setMenu(false)} className="mt-2 block rounded-lg px-2 py-3 text-base text-violet-300">
              Sign in
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}