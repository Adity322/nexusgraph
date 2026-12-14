"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Props = {
  title: string;
  body: string;
  src: string;
  alt: string;
};

export default function UseCaseCard({ title, body, src, alt }: Props) {
  const [failed, setFailed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  // catches an image that already failed before React hydrated
  useEffect(() => {
    const img = wrap.current?.querySelector("img");
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  return (
    <article className="group overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02] transition-colors duration-300 hover:border-emerald-400/30">
      <div ref={wrap} className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-emerald-500/15 via-[#0b1311] to-cyan-400/10">
        {!failed && (
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(min-width: 768px) 33vw, 100vw"
            onError={() => setFailed(true)}
            className="object-cover opacity-90 saturate-[0.85] transition duration-700 group-hover:scale-105 group-hover:opacity-100"
          />
        )}
        {/* tint + fade so any photo sits inside the dark emerald theme */}
        <div aria-hidden="true" className="absolute inset-0 bg-emerald-950/25 mix-blend-multiply" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#06090a] via-[#06090a]/20 to-transparent" />
        <h3 className="font-display absolute inset-x-0 bottom-0 px-5 pb-4 text-3xl text-white">{title}</h3>
      </div>
      <p className="px-5 pb-6 pt-4 leading-relaxed text-[#8a9a94]">{body}</p>
    </article>
  );
}