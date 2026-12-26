import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Copy, MessageCircle } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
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
  // The address is only known in the browser, so the QR code appears once the page is live.
  const [scanLink, setScanLink] = useState<string | null>(null);
  useEffect(() => {
    // Mémorise le code de la carte sur ce téléphone pour l'accueil.
    localStorage.setItem("m5_saved_client_code", code);
    setScanLink(`${window.location.origin}/admin?client=${encodeURIComponent(code)}`);
  }, [code]);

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
        >
          <div className="border-t border-border px-5 py-6 text-center">
            <h2 className="font-display text-2xl tracking-wide">Ton QR code</h2>
            <div className="mx-auto mt-3 flex size-52 items-center justify-center rounded-2xl bg-chip-light p-4">
              {scanLink ? (
                <QRCodeSVG
                  value={scanLink}
                  size={176}
                  level="M"
                  className="size-full"
                  title="QR code de ta carte de fidélité"
                />
              ) : null}
            </div>
            <p className="mt-3 text-sm font-semibold text-primary">
              Présente ce QR code à ton barbier à chaque passage.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Il le scanne avec son téléphone et ajoute ton tampon.
            </p>
          </div>
        </StampCard>
      </div>

      <Button asChild size="lg" className="mt-5 h-14 w-full text-base"><Link to="/rendez-vous/$code" params={{ code }}><CalendarDays />Prendre rendez-vous</Link></Button>

      <section className="mt-5 rounded-3xl border border-foreground/25 bg-card/90 p-5 backdrop-blur-sm">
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
        Garde ce lien : c'est ta carte. Tu la retrouves aussi avec ton numéro WhatsApp.
      </p>
    </PublicShell>
  );
}
