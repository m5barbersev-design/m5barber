import { Scissors } from "lucide-react";

import { cn } from "@/lib/utils";

export function PoleStripe({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("barber-stripe h-1.5 w-full", className)} />;
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <PoleStripe />
      <main className="mx-auto w-full max-w-md px-5 pb-16 pt-10">{children}</main>
    </div>
  );
}

export function SalonTitle({ name, subtitle }: { name: string; subtitle?: string }) {
  return (
    <header className="text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full border border-primary/50 text-primary">
        <Scissors className="size-5" aria-hidden="true" />
      </div>
      <h1 className="font-display text-6xl leading-none tracking-wide text-foreground">{name}</h1>
      {subtitle ? (
        <p className="mt-3 text-sm uppercase tracking-[0.25em] text-primary">{subtitle}</p>
      ) : null}
    </header>
  );
}
