import { useMutation, useQuery } from "@tanstack/react-query";
import { Gift, Scissors, Trash2, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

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
import { supabase } from "@/integrations/supabase/client";
import { errorText, historyQuery, type Customer } from "@/lib/admin";
import { isValidPhone, normalizePhone } from "@/lib/phone";

type Confirm = { title: string; text: string; action: string; run: () => void };

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export function CustomerDialog({
  customer,
  onClose,
  countryCode,
  onChanged,
  onUndo,
  requestConfirm,
}: {
  customer: Customer | null;
  onClose: () => void;
  countryCode: string;
  onChanged: () => void;
  onUndo: (customer: Customer) => void;
  requestConfirm: (confirm: Confirm) => void;
}) {
  return (
    <Dialog open={customer !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {customer ? (
          <Body
            key={customer.id}
            customer={customer}
            onClose={onClose}
            countryCode={countryCode}
            onChanged={onChanged}
            onUndo={onUndo}
            requestConfirm={requestConfirm}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  customer,
  onClose,
  countryCode,
  onChanged,
  onUndo,
  requestConfirm,
}: {
  customer: Customer;
  onClose: () => void;
  countryCode: string;
  onChanged: () => void;
  onUndo: (customer: Customer) => void;
  requestConfirm: (confirm: Confirm) => void;
}) {
  const [firstName, setFirstName] = useState(customer.first_name);
  const [phone, setPhone] = useState(customer.phone);
  const history = useQuery(historyQuery(customer.id));

  useEffect(() => {
    setFirstName(customer.first_name);
    setPhone(customer.phone);
  }, [customer.first_name, customer.phone]);

  const save = useMutation({
    mutationFn: async () => {
      const normalized = normalizePhone(phone, countryCode);
      if (!firstName.trim()) throw new Error("NAME_REQUIRED");
      if (!isValidPhone(normalized)) throw new Error("customers_phone_check");
      const { error } = await supabase
        .from("customers")
        .update({ first_name: firstName.trim(), phone: normalized })
        .eq("id", customer.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Client mis à jour");
      onChanged();
    },
    onError: (e) => toast.error(e.message === "NAME_REQUIRED" ? "Indique le prénom." : errorText(e)),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("customers").delete().eq("id", customer.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Client supprimé");
      onChanged();
      onClose();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const changed = firstName.trim() !== customer.first_name || phone !== customer.phone;

  return (
    <>
      <DialogHeader>
        <DialogTitle>{customer.first_name}</DialogTitle>
        <DialogDescription>
          Carte {customer.card_code} · Code parrain {customer.referral_code}
          {customer.referred_by ? " · Parrainé" : ""}
        </DialogDescription>
      </DialogHeader>

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <Label htmlFor="edit-name">Prénom</Label>
          <Input id="edit-name" maxLength={60} className="mt-2 h-11 text-base" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="edit-phone">Numéro WhatsApp</Label>
          <Input id="edit-phone" type="tel" inputMode="tel" className="mt-2 h-11 text-base" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <Button type="submit" variant="secondary" className="h-11 w-full" disabled={!changed || save.isPending}>
          {save.isPending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>

      <section>
        <h3 className="text-sm font-semibold">Historique</h3>
        {history.isPending ? (
          <p className="mt-2 text-sm text-muted-foreground">Chargement…</p>
        ) : history.isError ? (
          <p className="mt-2 text-sm text-destructive">Historique indisponible.</p>
        ) : history.data.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Aucune visite pour l'instant.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-lg border border-border">
            {history.data.map((v) => (
              <li key={v.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-3 py-2 text-sm">
                {v.kind === "reward" ? (
                  <Gift className="size-4 text-primary" aria-hidden="true" />
                ) : (
                  <Scissors className="size-4 text-muted-foreground" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="truncate">
                    {v.kind === "reward"
                      ? "Coupe offerte utilisée"
                      : `Coupe · +${v.stamps_added} tampon${v.stamps_added > 1 ? "s" : ""}${v.referrer_id ? " (bonus parrainage)" : ""}`}
                  </p>
                  <p className="text-xs text-muted-foreground">{dateFormat.format(new Date(v.created_at))}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="h-11"
          disabled={!history.data || history.data.length === 0}
          onClick={() => onUndo(customer)}
        >
          <Undo2 />
          Annuler la dernière
        </Button>
        <Button
          variant="destructive"
          className="h-11"
          disabled={remove.isPending}
          onClick={() =>
            requestConfirm({
              title: `Supprimer ${customer.first_name} ?`,
              text: "Sa carte, ses tampons et son historique seront effacés définitivement.",
              action: "Supprimer",
              run: () => remove.mutate(),
            })
          }
        >
          <Trash2 />
          Supprimer
        </Button>
      </div>
    </>
  );
}
