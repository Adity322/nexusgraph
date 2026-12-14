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

const HOME = "#top";

const cta =
  "inline-flex items-center rounded-xl bg-emerald-400 px-5 py-2.5 text-[15px] font-medium leading-none text-[#04130d] transition-colors hover:bg-emerald-300";

export default function LandingNav() {
  const { data: session } = authClient.useSession();
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(HOME);

  // scroll-spy: highlight the link whose section is currently in view
  useEffect(() => {
    const ids = LINKS.map((l) => l.href.slice(1));
    const onScroll = () => {
      const line = window.innerHeight * 0.35;
      let current = HOME;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = `#${id}`;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const linkClass = (href: string) =>
    `text-[15px] transition-colors hover:text-white ${
      active === href ? "text-emerald-300" : "text-[#9fb0aa]"
    }`;

  return (
    <header className="sticky top-0 z-40 transform-gpu px-3 pt-3 sm:px-5 sm:pt-4">
      {/* floating frosted pill */}
      <div className="rounded-[22px] border border-white/[0.12] bg-[#1a2723] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.7)]">
        <div className="flex items-center justify-between px-4 py-2.5 sm:px-5 md:grid md:grid-cols-[1fr_auto_1fr]">
          <div className="justify-self-start">
            <Logo />
          </div>

          <nav className="hidden items-center gap-7 md:flex">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={linkClass(HOME)}
            >
              Home
            </a>
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={linkClass(l.href)}>
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 justify-self-end">
            {session ? (
              <Link href="/dashboard" className={cta}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden px-2 text-[15px] text-[#cbd8d3] transition hover:text-white lg:inline-block"
                >
                  Sign in
                </Link>
                <Link href="/login" className={cta}>
                  Get started
                </Link>
              </>
            )}
            <button
              onClick={() => setMenu((m) => !m)}
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-expanded={menu}
              className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-[#cbd8d3] transition hover:bg-white/5 md:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {menu && (
          <nav className="border-t border-white/[0.08] px-5 pb-4 pt-2 md:hidden">
            {[{ href: HOME, label: "Home" }, ...LINKS].map((l) => (
              <a
                key={l.href}
                href={l.href === HOME ? "/" : l.href}
                onClick={(e) => {
                  if (l.href === HOME) {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                  setMenu(false);
                }}
                className={`block py-3 text-base ${active === l.href ? "text-emerald-300" : "text-[#cbd8d3]"}`}
              >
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
      </div>
    </header>
  );
}