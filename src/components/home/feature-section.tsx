"use client";

import { ArrowRight, Check, Info } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Reveal } from "./reveal";

export type FeatureCta = { label: string; href: string } | { label: string; soon: true };

type FeatureSectionProps = {
  /** Illustration on the left (desktop) when true; text always leads on mobile. */
  reversed?: boolean;
  tone: "white" | "mint";
  eyebrow: string;
  heading: string;
  description: string;
  points: string[];
  /** Optional factual clarification shown under the points (e.g. links never opened). */
  note?: string;
  cta: FeatureCta;
  image?: { src: string; alt: string; className?: string };
};

/**
 * One alternating feature block: balanced text/illustration columns, checkmarked
 * points and a clear CTA.
 * Destinations that are not implemented yet render as disabled "Soon" buttons.
 */
export function FeatureSection({
  reversed,
  tone,
  eyebrow,
  heading,
  description,
  points,
  note,
  cta,
  image,
}: FeatureSectionProps) {
  const { t } = useLanguage();
  const comingSoon = t("শীঘ্রই আসছে", "Coming soon");

  const body = (
    <Reveal className="max-w-xl">
      <p className="text-sm font-bold tracking-[0.16em] text-[#0F766E] uppercase dark:text-[#5EEAD4]">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{heading}</h2>
      <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{description}</p>

      <ul className="mt-6 space-y-3.5">
        {points.map((point, index) => (
          <li
            key={point}
            className="pt-item flex items-start gap-3 text-base sm:text-lg"
            style={{ transitionDelay: `${140 + index * 90}ms` }}
          >
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0F766E]/12 text-[#0F766E] dark:bg-[#5EEAD4]/15 dark:text-[#5EEAD4]">
              <Check className="size-3.5" strokeWidth={3} aria-hidden />
            </span>
            <span className="leading-7">{point}</span>
          </li>
        ))}
      </ul>

      {note && (
        <p className="mt-6 flex items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm leading-6 text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-[#0F766E] dark:text-[#5EEAD4]" aria-hidden />
          {note}
        </p>
      )}

      <div className="mt-8">
        {"soon" in cta ? (
          <Button
            size="lg"
            disabled
            title={comingSoon}
            className="gap-2.5 bg-primary/15 px-6 text-base text-muted-foreground opacity-100 disabled:opacity-100"
          >
            {cta.label}
            <span className="rounded-full border border-current px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase">
              {t("শীঘ্রই", "Soon")}
            </span>
            <span className="sr-only"> — {comingSoon}</span>
          </Button>
        ) : (
          <Button
            asChild
            size="lg"
            className="group gap-2.5 px-6 text-base"
          >
            <Link href={cta.href}>
              {cta.label}
              <ArrowRight
                className="transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          </Button>
        )}
      </div>
    </Reveal>
  );

  const media = image ? (
    <Reveal className={cn(reversed && "lg:order-first")} delay={80}>
      <div className="overflow-hidden border-y border-border/70 bg-card/60 p-2 transition-transform duration-300 hover:-translate-y-1 sm:p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- local optimized SVG asset */}
        <img
          src={image.src}
          alt={image.alt}
          loading="lazy"
          className={cn("h-auto w-full object-contain", image.className)}
        />
      </div>
    </Reveal>
  ) : null;

  return (
    <section
      className={cn(
        "px-6 py-20 sm:px-10 lg:px-8 lg:py-24",
        tone === "mint" ? "bg-[#E6F7F2] dark:bg-[#0C3038]" : "bg-white dark:bg-[#0A1B26]",
      )}
    >
      <div className={cn("mx-auto grid max-w-7xl items-center gap-10 lg:gap-16", image ? "lg:grid-cols-2" : "lg:grid-cols-1")}>
        {body}
        {media}
      </div>
    </section>
  );
}
