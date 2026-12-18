import { Crown } from "lucide-react";

import { cn } from "@/lib/utils";

/** One loyalty stamp drawn as a casino chip; the last one is gold and crowned. */
export function PokerChip({
  label,
  gold = false,
  dimmed = false,
  className,
}: {
  label: React.ReactNode;
  gold?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("relative block aspect-square w-full", dimmed && "opacity-35", className)}>
      {gold ? (
        <Crown
          aria-hidden="true"
          className="absolute -top-[42%] left-1/2 size-[55%] -translate-x-1/2 fill-primary text-primary"
          strokeWidth={1.5}
        />
      ) : null}
      <span
        className={cn(
          "flex size-full items-center justify-center rounded-full p-[13%] shadow-chip",
          gold ? "chip-edge-gold" : "chip-edge",
        )}
      >
        <span
          className={cn(
            "flex size-full items-center justify-center rounded-full border-2 text-sm font-extrabold leading-none",
            gold
              ? "border-gold-light bg-chip-dark text-primary"
              : "border-chip-light bg-chip-dark text-chip-light",
          )}
        >
          {label}
        </span>
      </span>
    </span>
  );
}

/** The row of chips: `stamps` of them lit, the rest dimmed, the last one gold. */
export function ChipRow({
  required,
  stamps,
  className,
  ...rest
}: {
  required: number;
  stamps: number;
  className?: string;
} & React.HTMLAttributes<HTMLUListElement>) {
  return (
    <ul className={cn("grid grid-cols-5 gap-x-2 gap-y-5 pt-4 sm:grid-cols-10", className)} {...rest}>
      {Array.from({ length: required }, (_, i) => {
        const last = i === required - 1;
        return (
          <li key={i}>
            <PokerChip label={i + 1} gold={last} dimmed={!last && i >= stamps} />
          </li>
        );
      })}
    </ul>
  );
}
