import { Gift } from "lucide-react";

import { ChipRow } from "@/components/poker-chip";

export function StampCard({
  firstName,
  stamps,
  required,
  rewards,
  children,
}: {
  firstName: string;
  stamps: number;
  required: number;
  rewards: number;
  children?: React.ReactNode;
}) {
  const remaining = Math.max(required - stamps, 0);
  return (
    <section className="overflow-hidden rounded-3xl border border-foreground/25 bg-card/90 shadow-gold backdrop-blur-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Carte de</p>
          <p className="truncate font-display text-3xl leading-tight tracking-wide">{firstName}</p>
        </div>
        <p className="shrink-0 font-display text-4xl leading-none text-primary">
          {stamps}
          <span className="text-xl text-muted-foreground">/{required}</span>
        </p>
      </div>
      <ChipRow
        required={required}
        stamps={stamps}
        className="px-5 pb-4 pt-8"
        aria-label={`${stamps} tampons sur ${required}`}
      />
      <p className="px-5 pb-5 text-sm text-muted-foreground">
        Encore <strong className="text-foreground">{remaining}</strong>{" "}
        {remaining > 1 ? "tampons" : "tampon"} avant ta coupe offerte.
      </p>
      {rewards > 0 ? (
        <div className="flex items-center gap-3 border-t border-primary/30 bg-primary/10 px-5 py-4 text-primary">
          <Gift className="size-5 shrink-0" aria-hidden="true" />
          <p className="text-sm font-semibold">
            {rewards > 1
              ? `Tu as ${rewards} coupes offertes à utiliser !`
              : "Tu as 1 coupe offerte à utiliser !"}
          </p>
        </div>
      ) : null}
      {children}
    </section>
  );
}
