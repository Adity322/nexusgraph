import Link from "next/link";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <svg width="33" height="33" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="currentColor" />
        <g fill="var(--on-brand)" stroke="var(--on-brand)" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 44L31 15L49 34L33 49M16 44L49 34" fill="none" strokeWidth="3.25" />
          <circle cx="16" cy="44" r="5" />
          <circle cx="31" cy="15" r="5.5" />
          <circle cx="49" cy="34" r="5" />
          <circle cx="33" cy="49" r="4" />
        </g>
      </svg>
      <span className="text-[20px] font-semibold tracking-[-0.055em]">NexusGraph</span>
    </Link>
  );
}
