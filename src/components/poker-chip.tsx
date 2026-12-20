import { Crown } from "lucide-react";

import { cn } from "@/lib/utils";

/** One loyalty stamp drawn as a casino chip; the last one is gold and crowned. */
export function PokerChip({
  label,
  gold = false,
  dimmed = false,
  compact = false,
  className,
}: {
  label: React.ReactNode;
  gold?: boolean;
  dimmed?: boolean;
  compact?: boolean;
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
            "flex size-full items-center justify-center rounded-full font-extrabold leading-none",
            compact ? "border text-[0.5625rem]" : "border-2 text-sm",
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
  compact = false,
  className,
  ...rest
}: {
  required: number;
  stamps: number;
  /** One tight line of small chips, for lists. */
  compact?: boolean;
  className?: string;
} & React.HTMLAttributes<HTMLUListElement>) {
  return (
    <ul
      className={cn(
        "grid",
        compact ? "grid-cols-10 gap-1 pt-3" : "grid-cols-5 gap-x-2 gap-y-5 pt-4 sm:grid-cols-10",
        className,
      )}
      {...rest}
    >
      {Array.from({ length: required }, (_, i) => {
        const last = i === required - 1;
        return (
          <li key={i}>
            <PokerChip label={i + 1} gold={last} dimmed={!last && i >= stamps} compact={compact} />
          </li>
        );
      })}
    </ul>
  );
}
