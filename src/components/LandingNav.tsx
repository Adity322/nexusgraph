"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import Logo from "@/components/Logo";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#preview", label: "Demo" },
  { href: "#faq", label: "FAQ" },
];

const solid =
  "rounded-md bg-emerald-400 px-4 py-2 text-sm font-medium text-[#04130d] transition hover:bg-emerald-300";

export default function LandingNav() {
  const { data: session } = authClient.useSession();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200 ${
        scrolled || menu ? "border-white/[0.08] bg-[#07090a]/90" : "border-transparent bg-[#07090a]/0"
      }`}
    >
      {/* full-width bar: logo hugs the left edge, actions hug the right edge */}
      <div className="flex items-center justify-between px-5 py-3.5 sm:px-8 md:grid md:grid-cols-[1fr_auto_1fr]">
        <div className="justify-self-start">
          <Logo />
        </div>

        <nav className="hidden items-center gap-8 text-sm text-[#8a9a94] md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 justify-self-end sm:gap-4">
          {session ? (
            <Link href="/dashboard" className={solid}>
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden text-sm text-[#cbd8d3] transition hover:text-white sm:inline-block">
                Sign in
              </Link>
              <Link href="/login" className={solid}>
                Get started
              </Link>
            </>
          )}
          <button
            onClick={() => setMenu((m) => !m)}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            className="grid h-9 w-9 place-items-center rounded-md border border-white/10 text-[#cbd8d3] transition hover:bg-white/5 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menu && (
        <nav className="border-t border-white/[0.08] px-5 pb-5 pt-2 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setMenu(false)} className="block py-3 text-base text-[#cbd8d3] hover:text-white">
              {l.label}
            </a>
          ))}
          {!session && (
            <Link href="/login" onClick={() => setMenu(false)} className="block py-3 text-base text-emerald-300">
              Sign in
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}