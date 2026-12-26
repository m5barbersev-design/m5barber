import { notifyOwner } from "@lovable.dev/email-js";

import { appointmentLabel } from "./booking";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { isValidPhone, normalizePhone, phoneCandidates } from "./phone";

export type Salon = { name: string; required: number; referralBonus: number };
export type Card = {
  code: string;
  firstName: string;
  stamps: number;
  rewards: number;
  referralCode: string;
  salon: Salon;
};
export type RegisterResult =
  | { ok: true; code: string; alreadyRegistered: boolean; referralApplied: boolean }
  | { ok: false; error: "phone" };

const CARD_COLUMNS = "card_code, first_name, stamps, rewards, referral_code";

async function loadSettings() {
  const { data, error } = await supabaseAdmin
    .from("settings")
    .select("salon_name, stamps_required, referral_bonus, default_country_code")
    .limit(1)
    .single();
  if (error) throw new Error(`Settings unavailable: ${error.message}`);
  return data;
}

type SettingsRow = Awaited<ReturnType<typeof loadSettings>>;

function toSalon(s: SettingsRow): Salon {
  return { name: s.salon_name, required: s.stamps_required, referralBonus: s.referral_bonus };
}

type CardRow = {
  card_code: string;
  first_name: string;
  stamps: number;
  rewards: number;
  referral_code: string;
};

function toCard(row: CardRow, s: SettingsRow): Card {
  return {
    code: row.card_code,
    firstName: row.first_name,
    stamps: row.stamps,
    rewards: row.rewards,
    referralCode: row.referral_code,
    salon: toSalon(s),
  };
}

export async function fetchSalon(): Promise<Salon> {
  return toSalon(await loadSettings());
}

export async function fetchCardByCode(code: string): Promise<Card | null> {
  const s = await loadSettings();
  const { data, error } = await supabaseAdmin
    .from("customers")
    .select(CARD_COLUMNS)
    .eq("card_code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) throw new Error(`Card lookup failed: ${error.message}`);
  return data ? toCard(data, s) : null;
}

async function findCodeByPhone(phone: string, countryCode: string): Promise<string | null> {
  const candidates = phoneCandidates(phone, countryCode);
  if (candidates.length === 0) return null;
  const { data, error } = await supabaseAdmin
    .from("customers")
    .select("card_code")
    .in("phone", candidates)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error(`Phone lookup failed: ${error.message}`);
  return data[0]?.card_code ?? null;
}

export async function fetchCardCodeByPhone(phone: string): Promise<string | null> {
  const s = await loadSettings();
  return findCodeByPhone(phone, s.default_country_code);
}

export async function registerCustomer(input: {
  firstName: string;
  phone: string;
  referralCode: string;
}): Promise<RegisterResult> {
  const s = await loadSettings();
  const phone = normalizePhone(input.phone, s.default_country_code);
  if (!isValidPhone(phone)) return { ok: false, error: "phone" };

  const existing = await findCodeByPhone(input.phone, s.default_country_code);
  if (existing) return { ok: true, code: existing, alreadyRegistered: true, referralApplied: false };

  const { data, error } = await supabaseAdmin.rpc("create_customer", {
    _first_name: input.firstName,
    _phone: phone,
    _referral_code: input.referralCode,
  });
  if (error) {
    if (error.message.includes("PHONE_EXISTS") || error.code === "23505") {
      const code = await findCodeByPhone(input.phone, s.default_country_code);
      if (code) return { ok: true, code, alreadyRegistered: true, referralApplied: false };
    }
    throw new Error(`Registration failed: ${error.message}`);
  }
  return {
    ok: true,
    code: data.card_code,
    alreadyRegistered: false,
    referralApplied: data.referred_by !== null,
  };
}

export type Booking = { appointment: { startsAt: string } | null; openDays: number[] };
export type Slot = { startsAt: string; free: boolean };
export type BookResult =
  | { ok: true; startsAt: string }
  | { ok: false; error: "taken" | "already" | "invalid" | "card" };

async function customerIdByCode(code: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("customers")
    .select("id")
    .eq("card_code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) throw new Error(`Card lookup failed: ${error.message}`);
  return data?.id ?? null;
}

/** The upcoming appointment of one card, and the days the salon takes bookings. */
export async function fetchBooking(code: string): Promise<Booking | null> {
  const id = await customerIdByCode(code);
  if (!id) return null;
  const [settings, appointment] = await Promise.all([
    supabaseAdmin.from("settings").select("booking_open_days").limit(1).single(),
    supabaseAdmin
      .from("appointments")
      .select("starts_at")
      .eq("customer_id", id)
      .eq("status", "booked")
      .gt("ends_at", new Date().toISOString())
      .order("starts_at")
      .limit(1),
  ]);
  if (settings.error) throw new Error(`Settings unavailable: ${settings.error.message}`);
  if (appointment.error) throw new Error(`Appointment lookup failed: ${appointment.error.message}`);
  const next = appointment.data[0];
  return {
    appointment: next ? { startsAt: next.starts_at } : null,
    openDays: settings.data.booking_open_days,
  };
}

/** Slots of one day with whether each is still free: never who booked them. */
export async function fetchSlots(day: string): Promise<Slot[]> {
  const { data, error } = await supabaseAdmin.rpc("booking_slots", { _day: day });
  if (error) throw new Error(`Slots unavailable: ${error.message}`);
  const rows = (data ?? []) as unknown as { starts_at: string; free: boolean }[];
  return rows.map((r) => ({ startsAt: r.starts_at, free: r.free }));
}

export async function bookSlot(code: string, startsAt: string, trap: string): Promise<BookResult> {
  const id = await customerIdByCode(code);
  if (!id) return { ok: false, error: "card" };
  const { data, error } = await supabaseAdmin.rpc("book_appointment", {
    _customer_id: id,
    _starts_at: startsAt,
  });
  if (error) {
    if (error.message.includes("SLOT_TAKEN")) return { ok: false, error: "taken" };
    if (error.message.includes("ALREADY_BOOKED")) return { ok: false, error: "already" };
    if (error.message.includes("SLOT_INVALID")) return { ok: false, error: "invalid" };
    throw new Error(`Booking failed: ${error.message}`);
  }
  if (!trap) {
    const { data: customer } = await supabaseAdmin.from("customers").select("first_name, phone").eq("id", id).single();
    await notifyOwner(
      { subject: "M5 Barber — Nouveau rendez-vous", text: `Un rendez-vous vient d'être réservé chez M5 Barber.\n\n${appointmentLabel(data.starts_at)}\nClient : ${customer?.first_name ?? "Client"}\nWhatsApp : +${customer?.phone ?? ""}\n\nOuvre l'onglet Rendez-vous de ton espace salon pour le retrouver.\nhttps://m5barber.lovable.app/admin?tab=rdv` },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `m5-booking-${data.id}` },
    );
  }
  return { ok: true, startsAt: data.starts_at };
}

export async function cancelBooking(code: string): Promise<{ ok: boolean }> {
  const id = await customerIdByCode(code);
  if (!id) return { ok: false };
  const { error } = await supabaseAdmin.rpc("cancel_appointment", { _customer_id: id });
  if (error) throw new Error(`Cancel failed: ${error.message}`);
  return { ok: true };
}
