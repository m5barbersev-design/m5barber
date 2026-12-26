import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCheck, Gift, LogOut, MessageCircle, Plus, ScanLine, Search, Send, Settings as SettingsIcon, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { PoleStripe } from "@/components/brand";
import { QrScannerDialog } from "@/components/qr-scanner";
import { CustomerDialog } from "@/components/customer-dialog";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { SalonAppointments } from "@/components/salon-appointments";
import { SalonDashboard } from "@/components/salon-dashboard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignOut } from "@/hooks/use-sign-out";
import { supabase } from "@/integrations/supabase/client";
import {
  customersQuery,
  dashboardQuery,
  errorText,
  settingsQuery,
  statsQuery,
  type AdminTab,
  type Customer,
  type Settings,
} from "@/lib/admin";
import {
  daysAbsent,
  fillMessage,
  lastVisitLabel,
  needsReminder,
  reminderLabel,
  remindersSent,
  salonWhatsappLink,
} from "@/lib/loyalty";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { parseScannedCode } from "@/lib/scan";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (s: Record<string, unknown>): { q?: string; tab?: AdminTab } => {
    // A scanned customer QR code opens /admin?client=<card code>: it becomes the search.
    const q = typeof s["client"] === "string" && s["client"] ? s["client"] : s["q"];
    const tab = s["tab"] === "relance" || s["tab"] === "rdv" || s["tab"] === "tableau-de-bord" ? s["tab"] : undefined;
    return {
      ...(typeof q === "string" && q ? { q: q.slice(0, 60) } : {}),
      ...(tab ? { tab } : {}),
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => ({
    meta: [
      { title: "Clients — Espace salon M5 Barber" },
      { name: "description", content: "Ajoute des tampons, offre des coupes et relance tes clients sur WhatsApp." },
      { property: "og:title", content: "Clients — Espace salon M5 Barber" },
      { property: "og:description", content: "Gestion des cartes de fidélité du salon." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page introuvable" text="Cette page n'existe pas." />,
});

type StampResult = {
  first_name: string;
  stamps: number;
  rewards: number;
  required: number;
  earned: number;
  referral_bonus: boolean;
};

type Confirm = { title: string; text: string; action: string; run: () => void };

function AdminPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qrNavigate = useNavigate();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const tab: AdminTab = search.tab ?? "clients";

  const [input, setInput] = useState(search.q ?? "");
  useEffect(() => {
    const t = setTimeout(() => {
      void navigate({
        to: ".",
        replace: true,
        search: (prev) => {
          const { q: _q, ...rest } = prev;
          return input.trim() ? { ...rest, q: input.trim() } : rest;
        },
      });
    }, 250);
    return () => clearTimeout(t);
  }, [input, navigate]);

  const customers = useQuery({ ...customersQuery(search.q ?? "", tab, settings.reminder_days), enabled: tab !== "rdv" });
  const stats = useQuery(statsQuery(settings.reminder_days));
  // Only loaded when the dashboard tab is open: the RPC does heavier aggregation.
  const dashboard = useQuery({ ...dashboardQuery, enabled: tab === "tableau-de-bord" });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin"] });

  const undo = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("undo_last_action", { _customer_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Dernière action annulée");
      void refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const stamp = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("add_stamp", { _customer_id: id });
      if (error) throw new Error(error.message);
      return data as StampResult;
    },
    onSuccess: (r, id) => {
      void refresh();
      const parts = [`${r.first_name} : ${r.stamps}/${r.required}`];
      if (r.referral_bonus) parts.push("bonus parrainage inclus");
      if (r.earned > 0) parts.push("coupe offerte gagnée !");
      toast.success(parts.join(" · "), {
        duration: 8000,
        action: { label: "Annuler", onClick: () => undo.mutate(id) },
      });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  // A scanned card gets its stamp straight away; the list then shows that
  // customer, so a free cut can be offered or the stamp undone.
  const scan = useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.from("customers").select("id").eq("card_code", code).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw new Error("CUSTOMER_NOT_FOUND");
      return data.id;
    },
    onSuccess: (id, code) => {
      setInput(code);
      stamp.mutate(id);
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const onScan = (text: string) => {
    const code = parseScannedCode(text);
    if (!code) {
      toast.error("Ce QR code n'est pas une carte du salon.");
      return;
    }
    setScanning(false);
    scan.mutate(code);
  };

  const redeem = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.rpc("redeem_reward", { _customer_id: id });
      if (error) throw new Error(error.message);
      return data as { first_name: string; rewards: number };
    },
    onSuccess: (r) => {
      void refresh();
      toast.success(`Coupe offerte utilisée pour ${r.first_name}`);
    },
    onError: (e) => toast.error(errorText(e)),
  });

  // Records each time the manager opens WhatsApp to remind a customer, so the
  // same customer is not offered again before the second reminder is due.
  const unremind = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("unmark_reminded", { _customer_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Relance annulée");
      void refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remind = useMutation({
    mutationFn: async (c: Customer) => {
      const { error } = await supabase.rpc("mark_reminded", { _customer_id: c.id });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_r, c) => {
      void refresh();
      toast.success(`Relance notée pour ${c.first_name}`, {
        duration: 8000,
        action: { label: "Annuler", onClick: () => unremind.mutate(c.id) },
      });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const list = customers.data ?? [];
  const selected = list.find((c) => c.id === selectedId) ?? null;
  const now = new Date();
  const setTab = (next: AdminTab) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const { tab: _tab, ...rest } = prev;
        return next === "clients" ? rest : { ...rest, tab: next };
      },
    });

  // The dashboard lists cards, not selected customer ids: resolve from the
  // already loaded list, or navigate to /admin?client=<code> when it is filtered out.
  const openCard = (cardCode: string) => {
    const match = list.find((c) => c.card_code === cardCode);
    if (match) {
      setSelectedId(match.id);
      return;
    }
    // The dashboard lists top customers and referrers, often outside the
    // currently loaded 200: filter the list so the dialog can show that card.
    void qrNavigate({ to: "/admin", search: { q: cardCode } });
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <PoleStripe />
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto w-full max-w-xl px-4 py-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h1 className="brush-title truncate py-1 text-3xl">{settings.salon_name}</h1>
            <div className="flex shrink-0 gap-1">
              <Button asChild variant="ghost" size="icon" aria-label="Réglages et QR code">
                <Link to="/reglages">
                  <SettingsIcon />
                </Link>
              </Button>
              <Button variant="ghost" size="icon" aria-label="Se déconnecter" onClick={() => void signOut()}>
                <LogOut />
              </Button>
            </div>
          </div>
          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Rechercher un client"
              placeholder="Prénom, numéro ou code…"
              className="h-12 pl-9 text-base"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist">
            {(
              [
                ["clients", "Clients", stats.data?.customers],
                ["relance", "À relancer", stats.data?.due],
                ["rdv", "Rendez-vous", stats.data?.appointments],
                ["tableau-de-bord", "Tableau de bord", undefined],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  "h-11 rounded-lg bg-secondary text-sm font-semibold text-secondary-foreground transition-colors",
                  tab === key && "bg-primary text-primary-foreground",
                )}
              >
                {label}
                {count !== undefined ? ` (${count})` : ""}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 pt-4">
        {tab === "rdv" ? <SalonAppointments settings={settings} onOpenCustomer={(code) => { setInput(code); void qrNavigate({ to: "/admin", search: { q: code } }); }} /> : tab === "tableau-de-bord" ? (
          dashboard.isPending ? (
            <p className="mt-8 text-center text-sm text-muted-foreground">Chargement du tableau de bord…</p>
          ) : dashboard.isError ? (
            <p role="alert" className="mt-8 text-center text-sm text-destructive">
              Impossible de charger le tableau de bord. Réessaie.
            </p>
          ) : dashboard.data ? (
            <SalonDashboard due={stats.data?.due} onOpenCustomer={openCard} />
          ) : null
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <Stat label="Coupes sur 30 jours" value={stats.data?.visits30} />
              <Stat label="Parrainages" value={stats.data?.referrals} />
            </dl>

            <ul className="mt-4 space-y-3">
              {list.map((c) => (
                <CustomerRow
                  key={c.id}
                  customer={c}
                  settings={settings}
                  now={now}
                  stamping={stamp.isPending && stamp.variables === c.id}
                  onStamp={() => stamp.mutate(c.id)}
                  onRedeem={() =>
                    setConfirm({
                      title: `Offrir une coupe à ${c.first_name} ?`,
                      text: "Une coupe offerte sera retirée de sa carte.",
                      action: "Offrir la coupe",
                      run: () => redeem.mutate(c.id),
                    })
                  }
                  onOpen={() => setSelectedId(c.id)}
                  onRemind={() => remind.mutate(c)}
                  prominentReminder={tab === "relance"}
                />
              ))}
            </ul>

            {customers.isPending ? (
              <p className="mt-8 text-center text-sm text-muted-foreground">Chargement…</p>
            ) : customers.isError ? (
              <p role="alert" className="mt-8 text-center text-sm text-destructive">
                Impossible de charger les clients. Réessaie.
              </p>
            ) : list.length === 0 ? (
              <p className="mt-8 text-center text-sm text-muted-foreground">
                {search.q
                  ? "Aucun client ne correspond."
                  : tab === "relance"
                    ? "Personne à relancer pour le moment."
                    : "Aucun client pour l'instant. Affiche le QR code du salon ou ajoute un client."}
              </p>
            ) : list.length === 200 ? (
              <p className="mt-6 text-center text-xs text-muted-foreground">
                200 premiers clients affichés. Utilise la recherche pour trouver les autres.
              </p>
            ) : null}
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-5 z-10 mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)_auto] gap-2 px-4">
        <Button
          size="lg"
          className="h-14 rounded-full px-5 text-base shadow-gold"
          onClick={() => setScanning(true)}
          disabled={scan.isPending}
        >
          <ScanLine />
          Scanner un client
        </Button>
        <Button
          size="lg"
          variant="secondary"
          className="h-14 rounded-full px-5 text-base"
          onClick={() => setAdding(true)}
        >
          <UserPlus />
          Ajouter
        </Button>
      </div>

      <QrScannerDialog open={scanning} onOpenChange={setScanning} onScan={onScan} />

      <AddCustomerDialog
        open={adding}
        onOpenChange={setAdding}
        countryCode={settings.default_country_code}
        onCreated={() => void refresh()}
      />

      <CustomerDialog
        customer={selected}
        onClose={() => setSelectedId(null)}
        countryCode={settings.default_country_code}
        onChanged={() => void refresh()}
        onUndo={(c) =>
          setConfirm({
            title: "Annuler la dernière action ?",
            text: `Le dernier tampon ou la dernière coupe offerte de ${c.first_name} sera retiré.`,
            action: "Annuler l'action",
            run: () => undo.mutate(c.id),
          })
        }
        requestConfirm={setConfirm}
      />

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Retour</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                confirm?.run();
                setConfirm(null);
              }}
            >
              {confirm?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-3xl leading-tight text-primary">{value ?? "–"}</dd>
    </div>
  );
}

function CustomerRow({
  customer: c,
  settings,
  now,
  stamping,
  onStamp,
  onRedeem,
  onOpen,
  onRemind,
  prominentReminder,
}: {
  customer: Customer;
  settings: Settings;
  now: Date;
  stamping: boolean;
  onStamp: () => void;
  onRedeem: () => void;
  onOpen: () => void;
  onRemind: () => void;
  /** In the "À relancer" tab the reminder is the main action of the card. */
  prominentReminder: boolean;
}) {
  const overdue = daysAbsent(c, now) >= settings.reminder_days;
  const due = needsReminder(c, settings.reminder_days, now);
  const reminded = reminderLabel(c, now);
  const cardLink = `${window.location.origin}/carte/${c.card_code}`;
  const cardText = `Salut ${c.first_name}, voici ta carte de fidélité ${settings.salon_name} : ${cardLink}`;
  const link = (text: string) =>
    salonWhatsappLink(c.phone, text, {
      business: settings.whatsapp_business,
      userAgent: window.navigator.userAgent,
    });
  const reminderLink = link(fillMessage(settings.reminder_message, c.first_name));
  // An app link must open in place: a new tab would stay blank behind WhatsApp.
  const newTab = (href: string) =>
    href.startsWith("https:") ? { target: "_blank", rel: "noopener noreferrer" } : {};
  const reminderText = remindersSent(c) > 0 ? "2e relance" : "Relancer";
  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-left">
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{c.first_name}</p>
          <p className={cn("truncate text-sm text-muted-foreground", overdue && "font-semibold text-destructive")}>
            {lastVisitLabel(c, now)}
          </p>
        </div>
        <p className="shrink-0 font-display text-3xl leading-none text-primary">
          {c.stamps}
          <span className="text-lg text-muted-foreground">/{settings.stamps_required}</span>
        </p>
      </button>
      {c.rewards > 0 ? (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
          <Gift className="size-3.5" aria-hidden="true" />
          {c.rewards > 1 ? `${c.rewards} coupes offertes` : "1 coupe offerte"}
        </p>
      ) : null}
      {reminded ? (
        <p className="mt-2 mr-2 inline-flex items-center gap-1.5 rounded-full bg-whatsapp/15 px-2.5 py-1 text-xs font-semibold text-whatsapp">
          <CheckCheck className="size-3.5" aria-hidden="true" />
          {reminded}
        </p>
      ) : null}
      {due && prominentReminder ? (
        <Button
          asChild
          variant="secondary"
          className="mt-3 h-14 w-full bg-whatsapp text-base font-bold text-whatsapp-foreground hover:bg-whatsapp/90"
        >
          <a href={reminderLink} {...newTab(reminderLink)} onClick={onRemind}>
            <MessageCircle />
            {remindersSent(c) > 0 ? "Envoyer le 2e rappel WhatsApp" : "Envoyer le rappel WhatsApp"}
          </a>
        </Button>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button className="h-11 flex-1 text-base" onClick={onStamp} disabled={stamping}>
          <Plus />
          {stamping ? "Ajout…" : "Tampon"}
        </Button>
        {c.rewards > 0 ? (
          <Button variant="secondary" className="h-11" onClick={onRedeem}>
            <Gift />
            Offrir
          </Button>
        ) : null}
        {due && !prominentReminder ? (
          <Button
            asChild
            variant="secondary"
            className="h-11 bg-whatsapp font-semibold text-whatsapp-foreground hover:bg-whatsapp/90"
          >
            <a href={reminderLink} {...newTab(reminderLink)} onClick={onRemind}>
              <MessageCircle />
              {reminderText}
            </a>
          </Button>
        ) : null}
        <Button asChild variant="outline" className="h-11">
          <a href={link(cardText)} {...newTab(link(cardText))}>
            <Send />
            Carte
          </a>
        </Button>
      </div>
    </li>
  );
}

function AddCustomerDialog({
  open,
  onOpenChange,
  countryCode,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countryCode: string;
  onCreated: () => void;
}) {
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [referral, setReferral] = useState("");

  const create = useMutation({
    mutationFn: async () => {
      const normalized = normalizePhone(phone, countryCode);
      if (!firstName.trim()) throw new Error("NAME_REQUIRED");
      if (!isValidPhone(normalized)) throw new Error("customers_phone_check");
      const { data, error } = await supabase.rpc("create_customer", {
        _first_name: firstName.trim(),
        _phone: normalized,
        _referral_code: referral.trim(),
      });
      if (error) throw new Error(error.message);
      return data;
    },
    onSuccess: (c) => {
      toast.success(`${c.first_name} est inscrit`);
      setFirstName("");
      setPhone("");
      setReferral("");
      onCreated();
      onOpenChange(false);
    },
    onError: (e) =>
      toast.error(e.message === "NAME_REQUIRED" ? "Indique le prénom." : errorText(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajouter un client</DialogTitle>
          <DialogDescription>Pour un client qui n'a pas scanné le QR code.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <div>
            <Label htmlFor="add-name">Prénom</Label>
            <Input id="add-name" maxLength={60} className="mt-2 h-12 text-base" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="add-phone">Numéro WhatsApp</Label>
            <Input id="add-phone" type="tel" inputMode="tel" className="mt-2 h-12 text-base" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="add-referral">Code de parrainage (facultatif)</Label>
            <Input id="add-referral" maxLength={12} className="mt-2 h-12 text-base uppercase" value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} />
          </div>
          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={create.isPending}>
            {create.isPending ? "Ajout…" : "Ajouter le client"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
