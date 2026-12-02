"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CompteRebours } from "./CompteRebours";

/** Bannière promo de l’accueil, animée à l’entrée. */
export function HeroPromo({
  reduction,
  visuel,
  finPromo,
}: {
  reduction: number;
  visuel: string | null;
  /** Fin de la promo la plus proche (ISO) — compte à rebours sous le CTA. */
  finPromo?: string | null;
}) {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Téléphone : bannière statique (page fixe)
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    let mort = false;
    let ctx: { revert(): void } | null = null;
    void import("gsap").then(({ gsap }) => {
      if (mort) return;
      ctx = gsap.context(() => {
        const tl = gsap.timeline({ delay: 0.15 });
        tl.from(".hp-txt > *", { y: 18, opacity: 0, duration: 0.6, stagger: 0.09, ease: "power3.out" })
          .from(".hp-img", { scale: 0.7, rotation: -8, opacity: 0, duration: 0.8, ease: "back.out(1.6)" }, 0.1);
      }, el);
    });
    return () => {
      mort = true;
      ctx?.revert();
    };
  }, []);

  return (
    <section
      ref={root}
      className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-vert-clair via-[#f6f5ec] to-dore-clair text-noir shadow-[0_18px_45px_-28px_rgb(21_97_61/0.5)] ring-1 ring-vert/10"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-white/55 blur-2xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 left-1/3 size-48 rounded-full bg-dore/15 blur-2xl"
      />
      <div className="relative flex min-h-44 items-center gap-3 p-5 sm:min-h-52 sm:gap-5 sm:p-7">
        <div className="hp-txt min-w-0 flex-1">
          <span className="inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-bordeaux shadow-sm ring-1 ring-bordeaux/10">
            Offre à durée limitée
          </span>
          <h2 className="mt-3 font-sans text-[1.55rem] font-extrabold leading-[1.08] tracking-tight text-noir sm:text-4xl">
            Jusqu&apos;à -{reduction} %
            <br />
            sur une sélection
          </h2>
          <Link
            href="#offres"
            className="press shine mt-4 inline-flex items-center gap-1.5 rounded-full bg-vert px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-vert/25 hover:bg-vert-fonce"
          >
            Voir les offres
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          {finPromo && (
            <p className="mt-3 inline-flex rounded-full bg-white/55 px-2.5 py-1 text-[11px] font-semibold text-gris-fonce">
              <CompteRebours fin={finPromo} prefixe="Se termine dans" />
            </p>
          )}
        </div>
        {visuel && (
          <div className="float relative shrink-0">
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 mx-auto size-28 rounded-full bg-white/80 shadow-inner sm:size-36"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={visuel}
              alt="Article en promotion"
              className="hp-img relative h-36 w-28 rounded-[1.6rem] object-cover shadow-2xl ring-4 ring-white/70 sm:h-44 sm:w-36"
            />
          </div>
        )}
      </div>
    </section>
  );
}
