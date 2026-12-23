import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import { MAX_REMINDERS, SECOND_REMINDER_DAYS, reminderCutoff } from "./loyalty";

// Salon-space reads: they run in the browser as the signed-in manager, and
// the database only answers accounts that hold the admin role.

export type Customer = Tables<"customers">;
export type Settings = Tables<"settings">;
export type Visit = Tables<"visits">;
export type AdminTab = "clients" | "relance" | "rdv" | "tableau-de-bord";

// Both conditions must hold: absent long enough, and either not reminded for
// this absence or waiting for the second and last reminder.
function dueFilters(reminderDays: number): [string, string] {
  const now = new Date();
  const cutoff = reminderCutoff(reminderDays, now);
  const secondCutoff = reminderCutoff(SECOND_REMINDER_DAYS, now);
  return [
    `last_visit_at.lt."${cutoff}",and(last_visit_at.is.null,created_at.lt."${cutoff}")`,
    `reminded_since_visit.is.false,and(reminder_count.lt.${MAX_REMINDERS},last_reminder_at.lt."${secondCutoff}")`,
  ];
}

export const settingsQuery = queryOptions({
  queryKey: ["admin", "settings"],
  queryFn: async (): Promise<Settings> => {
    const { data, error } = await supabase.from("settings").select("*").limit(1).single();
    if (error) throw new Error(error.message);
    return data;
  },
});

export const customersQuery = (q: string, tab: AdminTab, reminderDays: number) =>
  queryOptions({
    queryKey: ["admin", "customers", { q, tab, reminderDays }],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Customer[]> => {
      let query = supabase.from("customers").select("*");
      const safe = q.replace(/[,()"%*\\]/g, " ").trim();
      if (safe) {
        const clauses = [`first_name.ilike."%${safe}%"`, `card_code.ilike."%${safe}%"`];
        const digits = safe.replace(/\D/g, "");
        if (digits.length >= 2) clauses.push(`phone.ilike."%${digits}%"`);
        query = query.or(clauses.join(","));
      }
      if (tab === "relance") {
        const [absent, notReminded] = dueFilters(reminderDays);
        query = query
          .or(absent)
          .or(notReminded)
          .order("last_visit_at", { ascending: true, nullsFirst: false })
          .order("id");
      } else {
        query = query.order("created_at", { ascending: false }).order("id");
      }
      const { data, error } = await query.limit(200);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export type Stats = { customers: number; due: number; referrals: number; visits30: number; appointments: number };

export const statsQuery = (reminderDays: number) =>
  queryOptions({
    queryKey: ["admin", "stats", reminderDays],
    queryFn: async (): Promise<Stats> => {
      const count = () => supabase.from("customers").select("id", { count: "exact", head: true });
      const since = reminderCutoff(30, new Date());
      const [absent, notReminded] = dueFilters(reminderDays);
      const [all, due, referrals, visits, appointments] = await Promise.all([
        count(),
        count().or(absent).or(notReminded),
        count().not("referred_by", "is", null),
        supabase
          .from("visits")
          .select("id", { count: "exact", head: true })
          .eq("kind", "visit")
          .gte("created_at", since),
        supabase
          .from("appointments")
          .select("id", { count: "exact", head: true })
          .eq("status", "booked")
          .gt("ends_at", new Date().toISOString()),
      ]);
      const failed = [all, due, referrals, visits, appointments].find((r) => r.error);
      if (failed?.error) throw new Error(failed.error.message);
      return {
        customers: all.count ?? 0,
        due: due.count ?? 0,
        referrals: referrals.count ?? 0,
        visits30: visits.count ?? 0,
        appointments: appointments.count ?? 0,
      };
    },
  });

export type Referee = {
  id: string;
  first_name: string;
  card_code: string;
  created_at: string;
  /** True once the referred customer has had a first cut. */
  validated: boolean;
};
export type Referrer = {
  id: string;
  first_name: string;
  card_code: string;
  count: number;
  validated: number;
  referees: Referee[];
};
export type Dashboard = {
  customers: number;
  new_30: number;
  visits_30: number;
  visits_month: number;
  visits_total: number;
  rewards_pending: number;
  rewards_used: number;
  referrals: number;
  referrals_validated: number;
  weeks: { start: string; visits: number }[];
  referrers: Referrer[];
  loyal: { id: string; first_name: string; card_code: string; visits: number }[];
};

// Counted in the database over every customer and visit, not over the rows a list loaded.
export const dashboardQuery = queryOptions({
  queryKey: ["admin", "dashboard"],
  queryFn: async (): Promise<Dashboard> => {
    const { data, error } = await supabase.rpc("salon_dashboard");
    if (error) throw new Error(error.message);
    return data as unknown as Dashboard;
  },
});

export type Appointment = {
  id: string;
  starts_at: string;
  customer: { id: string; first_name: string; phone: string; card_code: string };
};

/** Upcoming appointments, soonest first. */
export const appointmentsQuery = queryOptions({
  queryKey: ["admin", "appointments"],
  queryFn: async (): Promise<Appointment[]> => {
    const { data, error } = await supabase
      .from("appointments")
      .select("id, starts_at, customer:customers(id, first_name, phone, card_code)")
      .eq("status", "booked")
      .gt("ends_at", new Date().toISOString())
      .order("starts_at")
      .order("id")
      .limit(200);
    if (error) throw new Error(error.message);
    return data;
  },
});

export const historyQuery = (customerId: string) =>
  queryOptions({
    queryKey: ["admin", "history", customerId],
    queryFn: async (): Promise<Visit[]> => {
      const { data, error } = await supabase
        .from("visits")
        .select("*")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error(error.message);
      return data;
    },
  });

export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  if (m.includes("TOO_FAST")) return "Tampon déjà ajouté à l'instant.";
  if (m.includes("NO_REWARD")) return "Aucune coupe offerte disponible.";
  if (m.includes("NOTHING_TO_UNDO")) return "Rien à annuler pour ce client.";
  if (m.includes("CUSTOMER_NOT_FOUND")) return "Client introuvable.";
  if (m.includes("PHONE_EXISTS") || m.includes("customers_phone_key")) return "Ce numéro est déjà inscrit.";
  if (m.includes("customers_phone_check")) return "Ce numéro n'est pas valide.";
  return "Une erreur est survenue. Réessaie.";
}
