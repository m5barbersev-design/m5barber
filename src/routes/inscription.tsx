import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { PublicShell, SalonTitle } from "@/components/brand";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register } from "@/lib/public.functions";
import { salonQuery } from "@/lib/queries";

export const Route = createFileRoute("/inscription")({
  validateSearch: (s: Record<string, unknown>): { parrain?: string } => {
    const p = s["parrain"];
    return typeof p === "string" && p.length > 0 && p.length <= 12 ? { parrain: p } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(salonQuery),
  head: () => ({
    meta: [
      { title: "Créer ma carte de fidélité — M5 Barber" },
      {
        name: "description",
        content: "Inscris-toi en 20 secondes avec ton prénom et ton numéro WhatsApp pour recevoir ta carte de fidélité.",
      },
      { property: "og:title", content: "Créer ma carte de fidélité — M5 Barber" },
      {
        property: "og:description",
        content: "Ton prénom, ton numéro WhatsApp, et ta carte est prête. Aucune application à installer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Inscription,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page introuvable" text="Cette page n'existe pas." />,
});

function Inscription() {
  const { data: salon } = useSuspenseQuery(salonQuery);
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [referral, setReferral] = useState(search.parrain ?? "");
  const [error, setError] = useState<string | null>(null);
  const submit = useServerFn(register);

  const signup = useMutation({
    mutationFn: () =>
      submit({ data: { firstName: firstName.trim(), phone, referralCode: referral.trim() } }),
    onSuccess: (res) => {
      if (!res.ok) {
        setError("Ce numéro ne semble pas valide. Vérifie-le.");
        return;
      }
      // Mémorise le code de la carte sur ce téléphone.
      localStorage.setItem("m5_saved_client_code", res.code);
      if (res.alreadyRegistered) toast.info("Tu as déjà une carte, la voici.");
      else if (referral.trim() && !res.referralApplied)
        toast.warning("Carte créée, mais ce code de parrainage est inconnu.");
      else toast.success("Ta carte est prête !");
      void navigate({ to: "/carte/$code", params: { code: res.code } });
    },
    onError: () => setError("Inscription impossible pour le moment. Réessaie."),
  });

  return (
    <PublicShell>
      <SalonTitle name={salon.name} subtitle="Créer ma carte" />
      <form
        className="mt-8 space-y-4 rounded-3xl border border-foreground/25 bg-card/85 p-5 backdrop-blur-sm sm:p-7"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          if (!firstName.trim()) return setError("Indique ton prénom.");
          if (phone.replace(/\D/g, "").length < 6) return setError("Indique ton numéro WhatsApp.");
          signup.mutate();
        }}
      >
        <div>
          <Label htmlFor="firstName">Prénom</Label>
          <Input
            id="firstName"
            autoComplete="given-name"
            maxLength={60}
            className="mt-2 h-12 text-base"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="phone">Numéro WhatsApp</Label>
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
        </div>
        <div>
          <Label htmlFor="referral">Code de parrainage (facultatif)</Label>
          <Input
            id="referral"
            autoCapitalize="characters"
            maxLength={12}
            className="mt-2 h-12 text-base uppercase"
            value={referral}
            onChange={(e) => setReferral(e.target.value.toUpperCase())}
          />
          {salon.referralBonus > 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Avec un code, toi et ton parrain gagnez {salon.referralBonus} tampon
              {salon.referralBonus > 1 ? "s" : ""} à ta première coupe.
            </p>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={signup.isPending}>
          {signup.isPending ? "Création…" : "Créer ma carte"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Déjà inscrit ?{" "}
        <Link to="/" className="text-primary underline underline-offset-4">
          Voir ma carte
        </Link>
      </p>
    </PublicShell>
  );
}
