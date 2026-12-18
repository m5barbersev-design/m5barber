import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { PublicShell, SalonTitle } from "@/components/brand";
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
        content: "Un tampon à chaque coupe, une coupe offerte. Retrouve ta carte avec ton numéro WhatsApp.",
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
  const find = useServerFn(findCardByPhone);
  const lookup = useMutation({
    mutationFn: (value: string) => find({ data: { phone: value } }),
    onSuccess: (res) => {
      if (res.code) void navigate({ to: "/carte/$code", params: { code: res.code } });
      else setNotFound(true);
    },
    onError: () => setNotFound(true),
  });

  return (
    <PublicShell>
      <SalonTitle name={salon.name} subtitle="Carte de fidélité" />
      <p className="mt-6 text-center text-base text-muted-foreground">
        1 coupe = 1 tampon. À {salon.required} tampons, ta coupe est offerte.
      </p>

      <form
        className="mt-8 rounded-2xl border border-border bg-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          setNotFound(false);
          if (phone.replace(/\D/g, "").length >= 6) lookup.mutate(phone);
          else setNotFound(true);
        }}
      >
        <Label htmlFor="phone" className="text-sm">
          Ton numéro WhatsApp
        </Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="70 12 34 56"
          className="mt-2 h-12 text-base"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {notFound ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Carte introuvable. Vérifie ton numéro ou crée ta carte.
          </p>
        ) : null}
        <Button type="submit" size="lg" className="mt-4 h-12 w-full text-base" disabled={lookup.isPending}>
          {lookup.isPending ? "Recherche…" : "Voir ma carte"}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-muted-foreground">Pas encore de carte ?</p>
        <Button asChild variant="outline" size="lg" className="mt-3 h-12 w-full text-base">
          <Link to="/inscription">Créer ma carte</Link>
        </Button>
      </div>

      <p className="mt-12 text-center text-xs text-muted-foreground">
        <Link to="/admin" className="underline underline-offset-4 hover:text-foreground">
          Espace salon
        </Link>
      </p>
    </PublicShell>
  );
}
