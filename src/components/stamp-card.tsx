import { Gift, Scissors } from "lucide-react";

import { cn } from "@/lib/utils";

export function StampCard({
  firstName,
  stamps,
  required,
  rewards,
}: {
  firstName: string;
  stamps: number;
  required: number;
  rewards: number;
}) {
  const remaining = Math.max(required - stamps, 0);
  return (
    <section className="overflow-hidden rounded-2xl border border-primary/30 bg-card shadow-gold">
      <div className="flex items-end justify-between border-b border-border px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Carte de</p>
          <p className="truncate font-display text-3xl leading-tight tracking-wide">{firstName}</p>
        </div>
        <p className="shrink-0 font-display text-4xl leading-none text-primary">
          {stamps}
          <span className="text-xl text-muted-foreground">/{required}</span>
        </p>
      </div>
      <ul className="grid grid-cols-5 gap-3 p-5" aria-label={`${stamps} tampons sur ${required}`}>
        {Array.from({ length: required }, (_, i) => {
          const filled = i < stamps;
          const last = i === required - 1;
          return (
            <li
              key={i}
              className={cn(
                "flex aspect-square items-center justify-center rounded-full border-2 border-dashed border-border text-muted-foreground",
                filled && "border-solid border-primary bg-primary text-primary-foreground",
              )}
            >
              {filled ? (
                <Scissors className="size-5" aria-hidden="true" />
              ) : last ? (
                <Gift className="size-5" aria-hidden="true" />
              ) : (
                <span className="text-sm font-semibold">{i + 1}</span>
              )}
            </li>
          );
        })}
      </ul>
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
    </section>
  );
}
