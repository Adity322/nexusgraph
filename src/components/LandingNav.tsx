"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";
import Logo from "./Logo";
import Icon from "./Icon";
import ThemeButton from "./ThemeButton";

const links = [
  ["how-it-works", "How it works"],
  ["features", "Features"],
  ["demo", "Interactive demo"],
  ["faq", "FAQ"],
];

export default function LandingNav() {
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    header.current?.querySelector<HTMLAnchorElement>("nav a")?.focus({ preventScroll: true });
    const outside = (event: Event) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    const media = matchMedia("(min-width: 900px)");
    const close = () => setOpen(false);
    media.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      media.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  return (
    <header
      ref={header}
      className="site-nav"
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          menu.current?.focus();
        }
      }}
    >
      <div className="page-width nav-inner">
        <Logo />
        <nav id="main-navigation" aria-label="Main navigation" data-expanded={open}>
          {links.map(([id, label]) => (
            <a key={id} href={"#" + id} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
          <Link className="nav-mobile-cta" href={session ? "/dashboard" : "/login?mode=signup"}>
            {session ? "My maps" : "Get started"}
          </Link>
        </nav>
        <div className="nav-actions">
          <ThemeButton />
          {!session && <Link href="/login">Sign in</Link>}
          <Link className="primary nav-cta" href={session ? "/dashboard" : "/login?mode=signup"}>
            {session ? "My maps" : "Get started"}
          </Link>
          <button
            type="button"
            className="icon-button nav-trigger"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="main-navigation"
            ref={menu}
            onClick={() => setOpen(!open)}
          >
            {open ? (
              <Icon name="close" />
            ) : (
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
                <path d="M1 4h16M1 9h16M1 14h16" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
export function StartMapping() {
  const { data: session } = authClient.useSession();
  return (
    <Link href={session ? "/dashboard" : "/login?mode=signup"} className="primary">
      {session ? "Open my maps" : "Create a map"}
      <Icon name="right" size={18} />
    </Link>
  );
}
