import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, MessageCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { appointmentsQuery, type Settings } from "@/lib/admin";
import { appointmentLabel, dayLabel } from "@/lib/booking";
import { salonWhatsappLink } from "@/lib/loyalty";

export function SalonAppointments({ settings, onOpenCustomer }: { settings: Settings; onOpenCustomer: (code: string) => void }) {
  const queryClient = useQueryClient();
  const appointments = useQuery(appointmentsQuery);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setCancelId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Rendez-vous annulé");
    },
    onError: () => toast.error("Impossible d'annuler le rendez-vous."),
  });
  return (
    <section>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3"><div><h2 className="font-display text-3xl tracking-wide">Les prochains rendez-vous</h2><p className="mt-1 text-sm text-muted-foreground">Heure du salon · Bamako. Les réservations ne comptent pas comme des passages.</p></div><Button variant="outline" size="icon" aria-label="Actualiser les rendez-vous" disabled={appointments.isFetching} onClick={() => void appointments.refetch()}><RefreshCw className={appointments.isFetching ? "animate-spin" : ""} /></Button></div>
      {appointments.isPending ? <p className="mt-8 text-center text-sm text-muted-foreground">Chargement des rendez-vous…</p> : appointments.isError ? <p role="alert" className="mt-8 text-sm text-destructive">Impossible de charger les rendez-vous. Appuie sur Actualiser.</p> : appointments.data.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-border p-8 text-center"><CalendarDays className="mx-auto size-9 text-primary" /><p className="mt-4 font-semibold">Aucun rendez-vous à venir</p><p className="mt-2 text-sm text-muted-foreground">Les clients réservent depuis leur carte de fidélité, avec le bouton « Prendre rendez-vous ».</p></div> : <ul className="mt-5 space-y-3">{appointments.data.map((a, i, list) => {
        const previous = list[i - 1];
        const showDay = !previous || a.starts_at.slice(0, 10) !== previous.starts_at.slice(0, 10);
        const customer = a.customer;
        const link = salonWhatsappLink(customer.phone, `Salut ${customer.first_name}, ton rendez-vous chez ${settings.salon_name} est prévu ${appointmentLabel(a.starts_at)}. À bientôt !`, { business: settings.whatsapp_business, userAgent: window.navigator.userAgent });
        return <li key={a.id}>{showDay ? <h3 className="mb-2 mt-5 text-sm font-bold capitalize text-primary">{dayLabel(a.starts_at)}</h3> : null}<article className="rounded-2xl border border-border bg-card p-4"><button className="w-full text-left" onClick={() => onOpenCustomer(customer.card_code)}><p className="font-bold">{customer.first_name}</p><p className="mt-1 text-sm capitalize text-primary">{appointmentLabel(a.starts_at)}</p><p className="mt-1 text-xs text-muted-foreground">+{customer.phone}</p></button><div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2"><Button asChild variant="secondary" className="h-11 bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"><a href={link} {...(link.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}><MessageCircle />Écrire au client</a></Button><Button variant="outline" className="h-11" onClick={() => setCancelId(a.id)}>Annuler</Button></div>{cancelId === a.id ? <div className="mt-3 rounded-xl border border-border p-3"><p className="text-sm">Annuler ce rendez-vous ? Préviens le client sur WhatsApp.</p><div className="mt-3 grid grid-cols-2 gap-2"><Button variant="outline" onClick={() => setCancelId(null)} disabled={cancel.isPending}>Garder</Button><Button variant="destructive" onClick={() => cancel.mutate(a.id)} disabled={cancel.isPending}>{cancel.isPending ? "Annulation…" : "Oui, annuler"}</Button></div></div> : null}</article></li>;
      })}</ul>}
      {appointments.data?.length === 200 ? <p className="mt-4 text-xs text-muted-foreground">Les 200 prochains rendez-vous sont affichés.</p> : null}
    </section>
  );
}
