import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { PoleStripe } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useSignOut } from "@/hooks/use-sign-out";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      // A scanned card QR leads to /admin?client=<code>: keep it through login.
      const client = new URLSearchParams(location.search).get("client")?.slice(0, 60);
      throw redirect({
        to: "/auth",
        ...(client ? { search: { client } } : {}),
      });
    }
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: data.user.id,
      _role: "admin",
    });
    return { userEmail: data.user.email ?? "", isAdmin: isAdmin === true };
  },
  component: SalonGate,
});

function SalonGate() {
  const { isAdmin, userEmail } = Route.useRouteContext();
  const signOut = useSignOut();
  if (isAdmin) return <Outlet />;
  return (
    <div className="min-h-screen bg-background">
      <PoleStripe />
      <div className="mx-auto max-w-md px-5 pt-24 text-center">
        <h1 className="font-display text-4xl tracking-wide">Accès non autorisé</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Le compte {userEmail} n'a pas accès à l'espace salon. Seul le compte du gérant peut y entrer.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => void signOut()}>
          Se déconnecter
        </Button>
      </div>
    </div>
  );
}
