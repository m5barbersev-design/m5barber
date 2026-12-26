import { queryOptions, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, notFound, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CalendarDays, Check, Clock, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PublicShell, SalonTitle } from "@/components/brand";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { appointmentLabel, bookingDays, dayLabel, dayParts, timeLabel } from "@/lib/booking";
import { whatsappLink } from "@/lib/loyalty";
import { bookAppointment, cancelAppointment, getBooking, getSlots } from "@/lib/public.functions";
import { cardQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const bookingQuery = (code: string) => queryOptions({
  queryKey: ["booking", code],
  queryFn: async () => {
    const booking = await getBooking({ data: { code } });
    if (!booking) throw notFound();
    return booking;
  },
});

export const Route = createFileRoute("/rendez-vous/$code")({
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(cardQuery(params.code)),
      context.queryClient.ensureQueryData(bookingQuery(params.code)),
    ]);
  },
  head: () => ({ meta: [
    { title: "Prendre rendez-vous — M5 Barber" },
    { name: "description", content: "Choisis ton créneau chez M5 Barber, sans compte ni application." },
    { property: "og:title", content: "Prendre rendez-vous — M5 Barber" },
    { property: "og:description", content: "Réserve ta prochaine coupe chez M5 Barber." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: BookingPage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Carte introuvable" text="Retrouve ta carte avec ton numéro pour prendre rendez-vous." />,
});

function BookingPage() {
  const { code } = Route.useParams();
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const { data: card } = useSuspenseQuery(cardQuery(code));
  const { data: booking } = useSuspenseQuery(bookingQuery(code));
  const days = hydrated ? bookingDays(booking.openDays, new Date()) : [];
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const day = pickedDay ?? days[0] ?? "";
  const [pickedTime, setPickedTime] = useState<string | null>(null);
  const [trap, setTrap] = useState("");
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const slots = useQuery({
    queryKey: ["slots", day],
    queryFn: () => getSlots({ data: { day } }),
    enabled: !!day && !booking.appointment,
    staleTime: 0,
  });
  const book = useServerFn(bookAppointment);
  const cancel = useServerFn(cancelAppointment);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["booking", code] }),
      queryClient.invalidateQueries({ queryKey: ["slots"] }),
      queryClient.invalidateQueries({ queryKey: ["admin"] }),
    ]);
  };
  const reserve = useMutation({
    mutationFn: (startsAt: string) => book({ data: { code, startsAt, trap } }),
    onSuccess: async (r) => {
      if (r.ok) toast.success("Ton rendez-vous est réservé !");
      else toast.error({ taken: "Ce créneau vient d'être réservé. Choisis-en un autre.", already: "Tu as déjà un rendez-vous à venir.", invalid: "Ce créneau n'est plus disponible.", card: "Carte introuvable." }[r.error]);
      setPickedTime(null);
      await refresh();
    },
    onError: () => toast.error("Impossible de réserver. Réessaie."),
  });
  const remove = useMutation({
    mutationFn: () => cancel({ data: { code } }),
    onSuccess: async (r) => {
      if (r.ok) toast.success("Rendez-vous annulé.");
      else toast.error("Carte introuvable.");
      setCancelConfirm(false);
      await refresh();
    },
    onError: () => toast.error("Impossible d'annuler. Réessaie."),
  });
  const next = booking.appointment;
  return (
    <PublicShell>
      <Button asChild variant="ghost" className="-ml-3 mb-5"><Link to="/carte/$code" params={{ code }}><ArrowLeft /> Ma carte</Link></Button>
      <SalonTitle name={card.salon.name} subtitle="Ton rendez-vous" />
      {next ? (
        <section className="mt-8 rounded-3xl border border-primary/60 bg-card/95 p-6 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary"><Check className="size-7" /></div>
          <h2 className="mt-4 font-display text-3xl tracking-wide">Ton fauteuil t'attend, {card.firstName}.</h2>
          <p className="mt-4 text-xl font-bold capitalize text-primary">{appointmentLabel(next.startsAt)}</p>
          <p className="mt-2 text-sm text-muted-foreground">Heure du salon · Bamako</p>
          <Button asChild variant="secondary" className="mt-6 h-12 w-full bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"><a href={whatsappLink("22396469154", `Salut M5 ! C'est ${card.firstName}, j'ai réservé pour ${appointmentLabel(next.startsAt)}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle /> Écrire au salon</a></Button>
          {cancelConfirm ? <div className="mt-4 rounded-xl border border-border p-4"><p className="text-sm">Annuler ce rendez-vous et libérer le créneau ?</p><div className="mt-3 grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => setCancelConfirm(false)} disabled={remove.isPending}>Garder</Button><Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>{remove.isPending ? "Annulation…" : "Oui, annuler"}</Button></div></div> : <Button variant="ghost" className="mt-3 text-muted-foreground" onClick={() => setCancelConfirm(true)}>Annuler mon rendez-vous</Button>}
        </section>
      ) : (
        <section className="mt-8 rounded-3xl border border-foreground/25 bg-card/95 p-5 sm:p-6">
          <div className="flex items-center gap-3"><CalendarDays className="size-6 shrink-0 text-primary" /><h2 className="font-display text-3xl tracking-wide">Choisis ton jour</h2></div>
          <p className="mt-2 text-sm text-muted-foreground">{card.firstName}, réserve ta prochaine coupe. Un rendez-vous à la fois, jusqu'à 14 jours à l'avance.</p>
          {hydrated && days.length === 0 ? <p className="mt-5 text-sm">Le salon ne propose pas de rendez-vous pour le moment.</p> : null}
          <div className="mt-5 grid grid-cols-5 gap-2" aria-label="Jours disponibles">{days.map((d) => {
            const parts = dayParts(d);
            return <button key={d} type="button" aria-pressed={day === d} aria-label={dayLabel(`${d}T12:00:00Z`)} onClick={() => { setPickedDay(d); setPickedTime(null); }} className={cn("flex min-h-16 flex-col items-center justify-center rounded-xl border border-border bg-secondary text-secondary-foreground", day === d && "border-primary bg-primary text-primary-foreground")}><span className="text-xs uppercase">{parts.weekday}</span><span className="font-display text-2xl">{parts.date}</span></button>;
          })}</div>
          <div className="mt-7 flex items-center gap-3"><Clock className="size-5 text-primary" /><h3 className="font-display text-2xl tracking-wide">Choisis ton heure</h3></div>
          <p className="mt-1 text-xs text-muted-foreground">Heure du salon · Bamako</p>
          {slots.isError ? <div role="alert" className="mt-4"><p className="text-sm text-destructive">Impossible de charger les créneaux.</p><Button variant="outline" className="mt-2" onClick={() => void slots.refetch()}>Réessayer</Button></div> : slots.isFetching ? <p role="status" className="mt-4 text-sm text-muted-foreground">Chargement des créneaux…</p> : day ? <div className="mt-4 grid grid-cols-4 gap-2">{slots.data?.map((s) => <Button key={s.startsAt} variant={pickedTime === s.startsAt ? "default" : "outline"} aria-pressed={pickedTime === s.startsAt} disabled={!s.free || reserve.isPending} onClick={() => setPickedTime(s.startsAt)} className="h-11 px-2" aria-label={`${timeLabel(s.startsAt)}${s.free ? "" : " indisponible"}`}>{timeLabel(s.startsAt)}</Button>)}</div> : null}
          {slots.data && !slots.isFetching && !slots.data.some((s) => s.free) ? <p className="mt-4 text-sm text-muted-foreground">Aucun créneau disponible ce jour. Choisis un autre jour.</p> : null}
          {pickedTime ? <p className="mt-5 text-center text-sm font-semibold capitalize text-primary">{appointmentLabel(pickedTime)}</p> : null}
          <div aria-hidden="true" className="hidden"><label htmlFor="booking-website">Site web</label><input id="booking-website" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></div>
          <Button size="lg" className="mt-5 h-14 w-full text-base" disabled={!pickedTime || reserve.isPending || slots.isFetching} onClick={() => pickedTime && reserve.mutate(pickedTime)}><CalendarDays />{reserve.isPending ? "Réservation…" : "Réserver mon rendez-vous"}</Button>
          <p className="mt-3 text-center text-xs text-muted-foreground">Tu peux annuler depuis cette page. La réservation n'ajoute pas de tampon : ton barbier scanne ta carte lors de ta coupe.</p>
        </section>
      )}
    </PublicShell>
  );
}
