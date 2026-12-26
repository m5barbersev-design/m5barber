import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, Copy, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { toast } from "sonner";

import { BookingSettings } from "@/components/booking-settings";
import { PoleStripe } from "@/components/brand";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { errorText, settingsQuery } from "@/lib/admin";

export const Route = createFileRoute("/_authenticated/reglages")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Réglages et QR code — Espace salon M5 Barber" },
      { name: "description", content: "QR code d'inscription du salon et règles de la carte de fidélité." },
      { property: "og:title", content: "Réglages et QR code — Espace salon M5 Barber" },
      { property: "og:description", content: "QR code d'inscription et règles de fidélité du salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page introuvable" text="Cette page n'existe pas." />,
});

const clamp = (value: string, min: number, max: number, fallback: number) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : Math.min(Math.max(n, min), max);
};

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const signupLink = `${window.location.origin}/inscription`;
  const onPreview = /lovableproject\.com|id-preview--|localhost/.test(window.location.host);

  const [form, setForm] = useState({
    salon_name: settings.salon_name,
    stamps_required: String(settings.stamps_required),
    reminder_days: String(settings.reminder_days),
    referral_bonus: String(settings.referral_bonus),
    default_country_code: settings.default_country_code,
    reminder_message: settings.reminder_message,
  });
  const [business, setBusiness] = useState(settings.whatsapp_business);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = useMutation({
    mutationFn: async () => {
      if (!form.salon_name.trim()) throw new Error("NAME_REQUIRED");
      const { error } = await supabase
        .from("settings")
        .update({
          salon_name: form.salon_name.trim().slice(0, 60),
          stamps_required: clamp(form.stamps_required, 2, 50, settings.stamps_required),
          reminder_days: clamp(form.reminder_days, 1, 365, settings.reminder_days),
          referral_bonus: clamp(form.referral_bonus, 0, 10, settings.referral_bonus),
          default_country_code: form.default_country_code.replace(/\D/g, "").slice(0, 4),
          reminder_message: form.reminder_message.trim().slice(0, 500) || settings.reminder_message,
          whatsapp_business: business,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      toast.success("Réglages enregistrés");
    },
    onError: (e) =>
      toast.error(e.message === "NAME_REQUIRED" ? "Indique le nom du salon." : errorText(e)),
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(signupLink);
      toast.success("Lien copié");
    } catch {
      toast.error("Copie impossible");
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16 print:bg-white print:pb-0">
      <PoleStripe className="print:hidden" />
      <div className="mx-auto w-full max-w-xl px-4 pt-4">
        <Button asChild variant="ghost" className="-ml-3 print:hidden">
          <Link to="/admin">
            <ArrowLeft />
            Clients
          </Link>
        </Button>

        <section className="mt-3 rounded-2xl border border-border bg-card p-5 text-center print:mt-16 print:border-0 print:bg-white print:text-black">
          <h1 className="brush-title text-4xl print:text-6xl">{settings.salon_name}</h1>
          <p className="mt-1 text-sm text-muted-foreground print:text-lg print:text-black">
            Scanne pour créer ta carte de fidélité
          </p>
          <div className="mx-auto mt-5 w-fit rounded-xl bg-white p-4">
            <QRCodeSVG value={signupLink} size={220} marginSize={0} title="QR code d'inscription" />
          </div>
          <p className="mt-4 text-sm text-muted-foreground print:text-lg print:text-black">
            1 coupe = 1 tampon · {settings.stamps_required} tampons = 1 coupe offerte
          </p>
          <p className="mt-3 break-all text-xs text-muted-foreground print:hidden">{signupLink}</p>
          {onPreview ? (
            <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary print:hidden">
              Ce QR code pointe vers l'adresse d'essai. Publie l'appli, puis imprime-le depuis l'adresse définitive.
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2 print:hidden">
            <Button variant="outline" className="h-11" onClick={() => void copy()}>
              <Copy />
              Copier le lien
            </Button>
            <Button className="h-11" onClick={() => window.print()}>
              <Printer />
              Imprimer
            </Button>
          </div>
        </section>

        <BookingSettings settings={settings} />

        <form
          className="mt-5 space-y-4 rounded-2xl border border-border bg-card p-5 print:hidden"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <h2 className="font-display text-2xl tracking-wide">Règles du salon</h2>
          <div>
            <Label htmlFor="salon_name">Nom du salon</Label>
            <Input id="salon_name" maxLength={60} className="mt-2 h-11 text-base" value={form.salon_name} onChange={set("salon_name")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="stamps_required">Tampons pour une coupe offerte</Label>
              <Input id="stamps_required" type="number" min={2} max={50} className="mt-2 h-11 text-base" value={form.stamps_required} onChange={set("stamps_required")} />
            </div>
            <div>
              <Label htmlFor="reminder_days">Jours avant relance</Label>
              <Input id="reminder_days" type="number" min={1} max={365} className="mt-2 h-11 text-base" value={form.reminder_days} onChange={set("reminder_days")} />
            </div>
            <div>
              <Label htmlFor="referral_bonus">Tampons bonus parrainage</Label>
              <Input id="referral_bonus" type="number" min={0} max={10} className="mt-2 h-11 text-base" value={form.referral_bonus} onChange={set("referral_bonus")} />
            </div>
            <div>
              <Label htmlFor="default_country_code">Indicatif du pays</Label>
              <Input id="default_country_code" inputMode="numeric" maxLength={4} placeholder="223" className="mt-2 h-11 text-base" value={form.default_country_code} onChange={set("default_country_code")} />
            </div>
          </div>
          <div>
            <Label htmlFor="reminder_message">Message de relance WhatsApp</Label>
            <Textarea id="reminder_message" rows={3} maxLength={500} className="mt-2 text-base" value={form.reminder_message} onChange={set("reminder_message")} />
            <p className="mt-2 text-xs text-muted-foreground">
              Écris {"{prenom}"} là où le prénom du client doit apparaître.
            </p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <Label htmlFor="whatsapp_business" className="text-base">
                Ouvrir dans WhatsApp Business
              </Label>
              <Switch id="whatsapp_business" checked={business} onCheckedChange={setBusiness} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Sur le téléphone du salon, les boutons « Relancer » et « Carte » ouvrent directement WhatsApp Business, avec
              le numéro du client et le message déjà écrits.
            </p>
          </div>
          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={save.isPending}>
            {save.isPending ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </form>
      </div>
    </div>
  );
}
