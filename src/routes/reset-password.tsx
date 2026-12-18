import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PublicShell, SalonTitle } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — M5 Barber" },
      { name: "description", content: "Choisis un nouveau mot de passe pour l'espace salon M5 Barber." },
      { property: "og:title", content: "Nouveau mot de passe — M5 Barber" },
      { property: "og:description", content: "Choisis un nouveau mot de passe pour l'espace salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);

  // The e-mail link opens this page with a recovery session.
  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    void supabase.auth.getSession().then(({ data }) => setReady(fromLink || data.session !== null));
  }, []);

  const submit = async () => {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error("Changement impossible. Redemande un lien par e-mail.");
    toast.success("Mot de passe changé");
    void navigate({ to: "/admin", replace: true });
  };

  return (
    <PublicShell>
      <SalonTitle name="Mot de passe" subtitle="Espace salon" />
      <div className="mt-8 rounded-2xl border border-border bg-card p-5">
        {ready === false ? (
          <p className="text-sm text-muted-foreground">
            Ce lien n'est plus valable. Redemande un lien depuis la page de connexion.
          </p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div>
              <Label htmlFor="new-password">Nouveau mot de passe</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                className="mt-2 h-12 text-base"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
              {busy ? "Un instant…" : "Enregistrer"}
            </Button>
          </form>
        )}
      </div>
    </PublicShell>
  );
}
