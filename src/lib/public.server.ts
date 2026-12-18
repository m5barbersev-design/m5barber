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
