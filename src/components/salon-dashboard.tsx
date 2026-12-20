import { useQuery } from "@tanstack/react-query";
import { Check, Clock, Users } from "lucide-react";

import { PokerChip } from "@/components/poker-chip";
import { dashboardQuery, type Dashboard } from "@/lib/admin";
import { cn } from "@/lib/utils";

const dayFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** The salon's numbers and the referral network: who brought whom. */
export function SalonDashboard({
  due,
  onOpenCustomer,
}: {
  due: number | undefined;
  onOpenCustomer: (cardCode: string) => void;
}) {
  const { data, isPending, isError } = useQuery(dashboardQuery);

  if (isPending) return <p className="mt-8 text-center text-sm text-muted-foreground">Chargement…</p>;
  if (isError) {
    return (
      <p role="alert" className="mt-8 text-center text-sm text-destructive">
        Impossible de charger le tableau de bord. Réessaie.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="dash-numbers">
        <SectionTitle id="dash-numbers">Chiffres clés</SectionTitle>
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <Stat label="Clients inscrits" value={data.customers} hint={`+${data.new_30} sur 30 jours`} />
          <Stat label="À relancer" value={due} hint="absents, pas encore relancés" />
          <Stat label="Coupes ce mois-ci" value={data.visits_month} hint={`${data.visits_30} sur 30 jours`} />
          <Stat label="Coupes au total" value={data.visits_total} />
          <Stat label="Coupes offertes en attente" value={data.rewards_pending} hint="gagnées, pas encore utilisées" />
          <Stat label="Coupes offertes utilisées" value={data.rewards_used} />
          <Stat label="Parrainages" value={data.referrals} hint="clients venus par un ami" />
          <Stat
            label="Parrainages validés"
            value={data.referrals_validated}
            hint="filleuls ayant fait leur 1re coupe"
          />
        </dl>
      </section>

      <WeekChart weeks={data.weeks} />

      <section aria-labelledby="dash-referrals">
        <SectionTitle id="dash-referrals">Qui a parrainé qui</SectionTitle>
        {data.referrers.length === 0 ? (
          <Empty>Aucun parrainage pour l'instant. Chaque client a un code à partager sur sa carte.</Empty>
        ) : (
          <ol className="mt-3 space-y-3">
            {data.referrers.map((r, i) => (
              <li key={r.id} className="rounded-2xl border border-foreground/15 bg-card p-4">
                <button
                  type="button"
                  onClick={() => onOpenCustomer(r.card_code)}
                  className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-left"
                >
                  <span className={cn("block w-10 shrink-0", i === 0 && "pt-3")}>
                    <PokerChip label={i + 1} gold={i === 0} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-bold">{r.first_name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {r.validated} sur {r.count} {r.count > 1 ? "ont fait" : "a fait"} sa 1re coupe
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-display text-3xl leading-none text-primary">{r.count}</span>
                    <span className="block text-xs text-muted-foreground">{r.count > 1 ? "filleuls" : "filleul"}</span>
                  </span>
                </button>
                <ul className="mt-3 divide-y divide-border border-t border-border">
                  {r.referees.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => onOpenCustomer(f.card_code)}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-left"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{f.first_name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            Inscrit le {dateFormat.format(new Date(f.created_at))}
                          </span>
                        </span>
                        {f.validated ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
                            <Check className="size-3.5" aria-hidden="true" />
                            1re coupe faite
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                            <Clock className="size-3.5" aria-hidden="true" />
                            Pas encore venu
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="dash-loyal">
        <SectionTitle id="dash-loyal">Clients les plus fidèles</SectionTitle>
        {data.loyal.length === 0 ? (
          <Empty>Aucune coupe enregistrée pour l'instant.</Empty>
        ) : (
          <ol className="mt-3 divide-y divide-border rounded-2xl border border-foreground/15 bg-card px-4">
            {data.loyal.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onOpenCustomer(c.card_code)}
                  className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3 text-left"
                >
                  <span className="w-5 shrink-0 font-display text-xl text-muted-foreground">{i + 1}</span>
                  <span className="truncate font-semibold">{c.first_name}</span>
                  <span className="shrink-0 text-sm text-primary">
                    {c.visits} {c.visits > 1 ? "coupes" : "coupe"}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="grid grid-cols-[auto_1fr] items-center gap-3 text-primary">
      <span className="text-sm font-bold uppercase tracking-[0.25em]">{children}</span>
      <span aria-hidden="true" className="h-px bg-primary/40" />
    </h2>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-center gap-3 rounded-2xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
      <Users className="size-5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function Stat({ label, value, hint }: { label: string; value: number | undefined; hint?: string }) {
  return (
    <div className="rounded-2xl border border-foreground/15 bg-card px-4 py-3">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd>
        <span className="block font-display text-4xl leading-tight text-primary">{value ?? "–"}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </dd>
    </div>
  );
}

function WeekChart({ weeks }: { weeks: Dashboard["weeks"] }) {
  const max = Math.max(1, ...weeks.map((w) => w.visits));
  return (
    <section aria-labelledby="dash-weeks">
      <SectionTitle id="dash-weeks">Coupes par semaine</SectionTitle>
      <ul className="mt-3 grid grid-cols-8 items-end gap-1.5 rounded-2xl border border-foreground/15 bg-card px-3 pb-3 pt-4">
        {weeks.map((w) => (
          <li key={w.start} className="min-w-0 text-center">
            <span className="block text-xs font-bold">{w.visits}</span>
            <span className="mt-1 flex h-24 items-end">
              <span
                className="gold-fill block w-full rounded-t-md"
                style={{ height: `${Math.max((w.visits / max) * 100, 3)}%` }}
              />
            </span>
            <span className="mt-1.5 block truncate text-[0.625rem] text-muted-foreground">
              {dayFormat.format(new Date(w.start))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">Chaque barre commence le lundi indiqué.</p>
    </section>
  );
}
