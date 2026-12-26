import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Settings } from "@/lib/admin";

const WEEKDAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function BookingSettings({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(settings.booking_open_time.slice(0, 5));
  const [close, setClose] = useState(settings.booking_close_time.slice(0, 5));
  const [duration, setDuration] = useState(String(settings.booking_slot_minutes));
  const [capacity, setCapacity] = useState(String(settings.booking_capacity));
  const [days, setDays] = useState(settings.booking_open_days);
  const save = useMutation({
    mutationFn: async () => {
      const minutes = Number(duration);
      const seats = Number(capacity);
      if (!open || !close || open >= close || !Number.isInteger(minutes) || minutes < 15 || minutes > 120 || !Number.isInteger(seats) || seats < 1 || seats > 10) throw new Error("INVALID");
      const { error } = await supabase.from("settings").update({
        booking_open_time: open,
        booking_close_time: close,
        booking_slot_minutes: minutes,
        booking_capacity: seats,
        booking_open_days: days,
        updated_at: new Date().toISOString(),
      }).eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { await queryClient.invalidateQueries(); toast.success("Horaires des rendez-vous enregistrés"); },
    onError: (e) => toast.error(e.message === "INVALID" ? "Vérifie les horaires, la durée et le nombre de clients." : "Impossible d'enregistrer les horaires."),
  });
  return (
    <form className="mt-5 space-y-5 rounded-2xl border border-border bg-card p-5 print:hidden" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <h2 className="flex items-center gap-3 font-display text-2xl tracking-wide"><CalendarDays className="text-primary" />Rendez-vous</h2>
      <p className="text-sm text-muted-foreground">Ces horaires déterminent les créneaux proposés aux clients. Heure de Bamako. Les rendez-vous déjà réservés sont conservés.</p>
      <fieldset><legend className="mb-3 text-sm font-semibold">Jours ouverts</legend><div className="grid grid-cols-2 gap-3">{WEEKDAYS.map((name, i) => <div key={name} className="flex items-center gap-3"><Checkbox id={`booking-day-${i}`} checked={days.includes(i + 1)} onCheckedChange={(checked) => setDays((prev) => checked ? [...prev, i + 1].sort() : prev.filter((d) => d !== i + 1))} /><Label htmlFor={`booking-day-${i}`}>{name}</Label></div>)}</div></fieldset>
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="booking-open">Ouverture</Label><Input id="booking-open" type="time" step={60} required className="mt-2 h-12 text-base" value={open} onChange={(e) => setOpen(e.target.value)} /></div><div><Label htmlFor="booking-close">Fermeture</Label><Input id="booking-close" type="time" step={60} required className="mt-2 h-12 text-base" value={close} onChange={(e) => setClose(e.target.value)} /></div><div><Label htmlFor="booking-duration">Durée d'un rendez-vous (min)</Label><Input id="booking-duration" type="number" min={15} max={120} required className="mt-2 h-12 text-base" value={duration} onChange={(e) => setDuration(e.target.value)} /></div><div><Label htmlFor="booking-capacity">Clients en même temps</Label><Input id="booking-capacity" type="number" min={1} max={10} required className="mt-2 h-12 text-base" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></div></div>
      <p className="text-xs text-muted-foreground">Décoche tous les jours pour suspendre les nouvelles réservations.</p>
      <Button type="submit" className="h-12 w-full text-base" disabled={save.isPending}>{save.isPending ? "Enregistrement…" : "Enregistrer les horaires"}</Button>
    </form>
  );
}
