import { Crown } from "lucide-react";

import tallArt from "@/assets/m5-bg-tall.jpg.asset.json";
import wideArt from "@/assets/m5-bg-wide.jpg.asset.json";
import { cn } from "@/lib/utils";

export function PoleStripe({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("barber-stripe h-1.5 w-full", className)} />;
}

/** Street-art backdrop: barber pole, cards, dice and billiard balls around a dark centre. */
function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 print:hidden">
      <picture className="block size-full">
        <source media="(min-aspect-ratio: 1/1)" srcSet={wideArt.url} />
        <img
          src={tallArt.url}
          alt=""
          fetchPriority="high"
          width={1008}
          height={1792}
          className="size-full object-cover object-bottom landscape:object-center"
        />
      </picture>
      <div className="absolute inset-0 bg-background/35" />
    </div>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip">
      <Backdrop />
      <PoleStripe />
      <main className="mx-auto w-full max-w-md px-5 pb-56 pt-8 landscape:pb-20 sm:max-w-xl">{children}</main>
    </div>
  );
}

export function RedStroke({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 26"
      preserveAspectRatio="none"
      className={cn("text-brand-red", className)}
    >
      <path
        fill="currentColor"
        d="M4 17C70 6 190 1 296 9c-22 1-40 3-52 5 14 0 26 1 34 3C190 13 96 16 14 25c8-3 18-5 28-6-14 0-26-1-38-2z"
      />
    </svg>
  );
}

/** Brush-lettered name with the gold crown and the red stroke under it. */
export function BrushName({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("brush-title inline-block -rotate-3 text-foreground", className)}>{name}</span>
  );
}

export function SalonTitle({ name, subtitle }: { name: string; subtitle?: string }) {
  return (
    <header className="text-center">
      <Crown
        aria-hidden="true"
        className="mx-auto size-12 fill-primary text-primary drop-shadow-lg sm:size-14"
        strokeWidth={1.5}
      />
      <h1 className="mt-1">
        <BrushName name={name} className="text-6xl sm:text-7xl" />
      </h1>
      <RedStroke className="mx-auto -mt-1 h-4 w-3/5" />
      {subtitle ? (
        <p className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-primary">
          <span aria-hidden="true" className="h-px bg-primary/60" />
          <span className="text-sm font-bold uppercase tracking-[0.3em] sm:text-base">{subtitle}</span>
          <span aria-hidden="true" className="h-px bg-primary/60" />
        </p>
      ) : null}
    </header>
  );
}
