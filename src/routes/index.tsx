import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Plus, Scissors, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

import { PublicShell, SalonTitle } from "@/components/brand";
import { ChipRow } from "@/components/poker-chip";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { findCardByPhone } from "@/lib/public.functions";
import { salonQuery } from "@/lib/queries";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(salonQuery),
  head: () => ({
    meta: [
      { title: "M5 Barber — Carte de fidélité" },
      {
        name: "description",
        content:
          "Ta carte de fidélité M5 Barber : un tampon à chaque coupe, une coupe offerte, sans application à installer.",
      },
      { property: "og:title", content: "M5 Barber — Carte de fidélité" },
      {
        property: "og:description",
        content:
          "Un tampon à chaque coupe, une coupe offerte. Retrouve ta carte avec ton numéro WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page introuvable" text="Cette page n'existe pas." />,
});

function Index() {
  const { data: salon } = useSuspenseQuery(salonQuery);
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [savedCode, setSavedCode] = useState<string | null>(null);
  const [savedLink, setSavedLink] = useState<string | null>(null);
  const [inscriptionLink, setInscriptionLink] = useState<string | null>(null);
  const find = useServerFn(findCardByPhone);
  const lookup = useMutation({
    mutationFn: (value: string) => find({ data: { phone: value } }),
    onSuccess: (res) => {
      if (res.code) void navigate({ to: "/carte/$code", params: { code: res.code } });
      else setNotFound(true);
    },
    onError: () => setNotFound(true),
  });

  useEffect(() => {
    const code = localStorage.getItem("m5_saved_client_code");
    if (code) {
      setSavedCode(code);
      setSavedLink(`${window.location.origin}/admin?client=${encodeURIComponent(code)}`);
    }
    setInscriptionLink(`${window.location.origin}/inscription`);
  }, []);

  return (
    <PublicShell>
      <SalonTitle name={salon.name} subtitle="Carte de fidélité" />
      <p className="mt-5 text-center text-lg font-medium text-foreground">
        1 coupe = 1 tampon. À {salon.required} tampons,{" "}
        <strong className="font-bold text-primary">ta coupe est offerte.</strong>
      </p>

      {/* Carte déjà enregistrée sur ce téléphone */}
      {savedCode && savedLink ? (
        <div className="mt-6 rounded-3xl border border-primary bg-card/90 p-5 backdrop-blur-sm text-center">
          <h3 className="font-display text-xl tracking-wide text-primary mb-3">
            Ta carte est déjà enregistrée
          </h3>
          <div className="mx-auto mt-3 flex size-52 items-center justify-center rounded-2xl bg-white p-4">
            <QRCodeSVG
              value={savedLink}
              size={176}
              level="M"
              className="size-full"
              title="QR code de ta carte de fidélité"
            />
          </div>
          <p className="mt-3 text-sm font-semibold text-primary">{savedCode}</p>
          <div className="mt-4 flex flex-col sm:flex-row gap-2 justify-center">
            <Button
              size="lg"
              className="h-12 w-full sm:w-auto"
              onClick={() =>
                navigate({ to: "/carte/$code", params: { code: savedCode } })
              }
            >
              <Smartphone className="size-5!" />
              Accéder à ma carte
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                localStorage.removeItem("m5_saved_client_code");
                setSavedCode(null);
                setSavedLink(null);
              }}
            >
              Changer de compte
            </Button>
          </div>
        </div>
      ) : null}

      {/* QR code d'inscription du salon */}
      <div className="mt-6 rounded-3xl border border-primary bg-card/85 p-5 backdrop-blur-sm text-center">
        <h3 className="font-display text-xl tracking-wide text-primary mb-3">
          Nouveau client ?
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">Scanne pour t'inscrire</p>
        {inscriptionLink ? (
          <div className="mx-auto mt-3 flex size-52 items-center justify-center rounded-2xl bg-white p-4">
            <QRCodeSVG
              value={inscriptionLink}
              size={176}
              level="M"
              className="size-full"
              title="QR code d'inscription M5 Barber"
            />
          </div>
        ) : null}
        <p className="mt-3 text-sm font-semibold text-primary">
          M5 Barber — Inscription
        </p>
      </div>

      <form
        className="mt-7 rounded-3xl border border-foreground/25 bg-card/85 p-5 backdrop-blur-sm sm:p-7"
        onSubmit={(e) => {
          e.preventDefault();
          setNotFound(false);
          if (phone.replace(/\D/g, "").length >= 6) lookup.mutate(phone);
          else setNotFound(true);
        }}
      >
        <Label htmlFor="phone" className="flex items-center gap-2 text-sm">
          <Smartphone className="size-4 text-primary" aria-hidden="true" />
          Ton numéro WhatsApp
        </Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="70 12 34 56"
          className="mt-2 h-12 rounded-full px-5 text-base"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {notFound ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Carte introuvable. Vérifie ton numéro ou crée ta carte.
          </p>
        ) : null}
        <ChipRow required={salon.required} stamps={salon.required} className="mt-5" aria-hidden="true" />
        <Button type="submit" size="lg" className="mt-6 h-14 w-full text-lg" disabled={lookup.isPending}>
          <Scissors className="size-5!" />
          {lookup.isPending ? "Recherche…" : "Voir ma carte"}
          <ChevronRight className="size-5!" />
        </Button>
      </form>

      <div className="mt-8 text-center">
        <p className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-sm text-muted-foreground">
          <span aria-hidden="true" className="h-px bg-border" />
          Pas encore de carte ?
          <span aria-hidden="true" className="h-px bg-border" />
        </p>
        <Button asChild variant="outline" size="lg" className="mt-4 h-12 w-full max-w-xs text-base font-semibold">
          <Link to="/inscription">
            <Plus />
            S'inscrire maintenant
          </Link>
        </Button>
      </div>

      <p className="mt-10 text-center text-xs text-muted-foreground">
        <Link to="/admin" className="underline underline-offset-4 hover:text-foreground">
          Espace salon
        </Link>
      </p>
    </PublicShell>
  );
}
