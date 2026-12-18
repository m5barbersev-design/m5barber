import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { PublicShell, SalonTitle } from "@/components/brand";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { StampCard } from "@/components/stamp-card";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/lib/loyalty";
import { cardQuery } from "@/lib/queries";

export const Route = createFileRoute("/carte/$code")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(cardQuery(params.code)),
  head: () => ({
    meta: [
      { title: "Ma carte de fidélité — M5 Barber" },
      { name: "description", content: "Ta carte de fidélité M5 Barber : tes tampons et ton code de parrainage." },
      { property: "og:title", content: "Ma carte de fidélité — M5 Barber" },
      { property: "og:description", content: "Tes tampons, ta coupe offerte et ton code de parrainage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CardPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <RouteNotFound title="Carte introuvable" text="Ce lien ne correspond à aucune carte. Retrouve-la avec ton numéro." />
  ),
});

function CardPage() {
  const { code } = Route.useParams();
  const { data: card } = useSuspenseQuery(cardQuery(code));
  const bonus = card.salon.referralBonus;

  const share = () => {
    const link = `${window.location.origin}/inscription?parrain=${card.referralCode}`;
    const text = `Viens chez ${card.salon.name} ! Inscris-toi avec mon code ${card.referralCode} : ${link}`;
    window.open(whatsappLink(null, text), "_blank", "noopener");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(card.referralCode);
      toast.success("Code copié");
    } catch {
      toast.error("Copie impossible");
    }
  };

  return (
    <PublicShell>
      <SalonTitle name={card.salon.name} subtitle="Carte de fidélité" />
      <div className="mt-8">
        <StampCard
          firstName={card.firstName}
          stamps={card.stamps}
          required={card.salon.required}
          rewards={card.rewards}
        />
      </div>

      <section className="mt-5 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-2xl tracking-wide">Parraine un ami</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {bonus > 0
            ? `À sa première coupe, vous gagnez chacun ${bonus} tampon${bonus > 1 ? "s" : ""}.`
            : "Partage ton code à tes amis."}
        </p>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-dashed border-primary/50 px-4 py-3">
          <p className="truncate font-display text-3xl tracking-[0.2em] text-primary">{card.referralCode}</p>
          <Button type="button" variant="ghost" size="icon" onClick={copy} aria-label="Copier mon code">
            <Copy />
          </Button>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={share}
          className="mt-4 h-12 w-full bg-whatsapp text-base text-whatsapp-foreground hover:bg-whatsapp/90"
        >
          <MessageCircle />
          Partager sur WhatsApp
        </Button>
      </section>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        Garde ce lien : c'est ta carte. Montre-la au salon à chaque coupe.
      </p>
    </PublicShell>
  );
}
