import Link from "next/link";
import { useId } from "react";

export default function Logo({ href = "/", tone = "light" }: { href?: string; tone?: "light" | "dark" }) {
  // unique per instance so two logos on one page never share (or lose) a gradient
  const gid = `logo-g-${useId().replace(/:/g, "")}`;
  return (
    <Link href={href} className="flex items-center gap-3">
      <svg width="36" height="36" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#10b981" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${gid})`} />
        <g stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".9">
          <path d="M32 32L14 17M32 32L50 15M32 32L51 47M32 32L15 49" />
        </g>
        <g fill="#fff">
          <circle cx="32" cy="32" r="9" />
          <circle cx="14" cy="17" r="5" />
          <circle cx="50" cy="15" r="5" />
          <circle cx="51" cy="47" r="5" />
          <circle cx="15" cy="49" r="5" />
        </g>
      </svg>
      <span className={`text-lg font-semibold tracking-tight ${tone === "dark" ? "text-[#14201b]" : "text-white"}`}>NexusGraph</span>
    </Link>
  );
}