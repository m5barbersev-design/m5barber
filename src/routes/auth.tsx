import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PublicShell, SalonTitle } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { salonTargetFromSearch } from "@/lib/auth-redirect";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { client?: string } => {
    const client = typeof s["client"] === "string" && s["client"].trim();
    return client ? { client: client.slice(0, 60) } : {};
  },
  head: () => ({
    meta: [
      { title: "Espace salon — M5 Barber" },
      { name: "description", content: "Connexion à l'espace salon M5 Barber pour gérer les cartes de fidélité." },
      { property: "og:title", content: "Espace salon — M5 Barber" },
      { property: "og:description", content: "Connexion réservée au gérant du salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const goToSalon = () => void navigate(salonTargetFromSearch(search));

  // Already signed in: open the salon space, keeping the scanned card handy.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ ...salonTargetFromSearch(search), replace: true });
    });
  }, [navigate, search]);

  const submit = async () => {
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return void toast.error("E-mail ou mot de passe incorrect, ou e-mail non confirmé.");
        goToSalon();
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return void toast.error("Envoi impossible. Vérifie l'adresse e-mail.");
        setNotice("Si ce compte existe, un e-mail pour changer le mot de passe vient d'être envoyé.");
      }
    } finally {
      setBusy(false);
    }
  };

  const submitLabel = mode === "signin" ? "Se connecter" : "Recevoir le lien";

  return (
    <PublicShell>
      <SalonTitle name="Espace salon" subtitle="Réservé au gérant" />

      <div className="mt-8 rounded-2xl border border-border bg-card p-5">

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div>
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="mt-2 h-12 text-base"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" ? (
            <div>
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={8}
                className="mt-2 h-12 text-base"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-lg bg-primary/10 px-3 py-2 text-sm text-primary">
              {notice}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
            {busy ? "Un instant…" : submitLabel}
          </Button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-2 text-sm">
          {mode === "signin" ? (
            <button type="button" className="text-muted-foreground underline underline-offset-4" onClick={() => setMode("forgot")}>
              Mot de passe oublié ?
            </button>
          ) : (
            <button type="button" className="text-muted-foreground underline underline-offset-4" onClick={() => setMode("signin")}>
              J'ai déjà un compte
            </button>
          )}
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          L'accès est réservé au gérant : les comptes sont créés sur invitation, pas depuis cette page.
        </p>
      </div>

      <p className="mt-8 text-center text-xs text-muted-foreground">
        <Link to="/" className="underline underline-offset-4 hover:text-foreground">
          Retour à la carte de fidélité
        </Link>
      </p>
    </PublicShell>
  );
}
