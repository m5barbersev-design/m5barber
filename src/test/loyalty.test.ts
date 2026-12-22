import { describe, expect, it } from "vitest";

import { fillMessage, needsReminder, reminderLabel, salonWhatsappLink } from "@/lib/loyalty";
import { normalizePhone, phoneCandidates } from "@/lib/phone";

const now = new Date("2026-12-18T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

describe("relance après 15 jours sans visite", () => {
  it("ne relance pas avant 15 jours", () => {
    expect(needsReminder({ last_visit_at: daysAgo(14), created_at: daysAgo(90) }, 15, now)).toBe(false);
  });
  it("relance à partir de 15 jours", () => {
    expect(needsReminder({ last_visit_at: daysAgo(15), created_at: daysAgo(90) }, 15, now)).toBe(true);
  });
  it("relance un client inscrit mais jamais venu depuis 15 jours", () => {
    expect(needsReminder({ last_visit_at: null, created_at: daysAgo(20) }, 15, now)).toBe(true);
    expect(needsReminder({ last_visit_at: null, created_at: daysAgo(3) }, 15, now)).toBe(false);
  });
});

describe("suivi des relances déjà envoyées", () => {
  const absent = { last_visit_at: daysAgo(20), created_at: daysAgo(90) };
  it("ne propose pas deux fois la relance pour la même absence", () => {
    expect(needsReminder({ ...absent, last_reminder_at: daysAgo(2), reminder_count: 1 }, 15, now)).toBe(false);
  });
  it("propose une seconde relance 3 jours après la première", () => {
    expect(needsReminder({ ...absent, last_reminder_at: daysAgo(3), reminder_count: 1 }, 15, now)).toBe(true);
  });
  it("ne propose plus rien après la seconde relance", () => {
    const old = { last_visit_at: daysAgo(200), created_at: daysAgo(300) };
    expect(needsReminder({ ...old, last_reminder_at: daysAgo(3), reminder_count: 2 }, 15, now)).toBe(false);
    expect(needsReminder({ ...old, last_reminder_at: daysAgo(120), reminder_count: 2 }, 15, now)).toBe(false);
  });
  it("repart de zéro quand le client est revenu depuis la relance", () => {
    const back = { last_visit_at: daysAgo(16), created_at: daysAgo(90), last_reminder_at: daysAgo(30), reminder_count: 2 };
    expect(needsReminder(back, 15, now)).toBe(true);
    expect(reminderLabel(back, now)).toBeNull();
  });
  it("affiche depuis quand le client a été relancé", () => {
    expect(reminderLabel({ ...absent, last_reminder_at: daysAgo(3), reminder_count: 1 }, now)).toBe("Relancé il y a 3 j");
    expect(reminderLabel({ ...absent, last_reminder_at: daysAgo(0), reminder_count: 1 }, now)).toBe("Relancé aujourd'hui");
    expect(reminderLabel({ ...absent, last_reminder_at: daysAgo(1), reminder_count: 2 }, now)).toBe(
      "Relancé 2 fois · dernière il y a 1 j",
    );
    expect(reminderLabel(absent, now)).toBeNull();
  });
});

describe("numéros WhatsApp (indicatif 223)", () => {
  it("ajoute l'indicatif à un numéro local", () => {
    expect(normalizePhone("70 12 34 56", "223")).toBe("22370123456");
  });
  it("garde un numéro déjà complet", () => {
    expect(normalizePhone("+223 70 12 34 56", "223")).toBe("22370123456");
    expect(normalizePhone("0022370123456", "223")).toBe("22370123456");
    expect(normalizePhone("22370123456", "223")).toBe("22370123456");
  });
  it("ajoute l'indicatif à un numéro local qui commence par 223", () => {
    expect(normalizePhone("22312345", "223")).toBe("22322312345");
  });
  it("ne touche pas à un numéro d'un autre pays saisi avec +", () => {
    expect(normalizePhone("+33 6 12 34 56 78", "223")).toBe("33612345678");
  });
  it("retrouve une carte quel que soit le format enregistré", () => {
    // enregistré sans indicatif, saisi avec
    expect(phoneCandidates("+223 70 12 34 56", "223")).toContain("70123456");
    // enregistré avec indicatif, saisi sans
    expect(phoneCandidates("70123456", "223")).toContain("22370123456");
    // enregistré avec un zéro devant
    expect(phoneCandidates("22370123456", "223")).toContain("070123456");
  });
});

describe("message de relance", () => {
  it("met le prénom du client dans le message", () => {
    expect(fillMessage("{prenom}, ton dégradé repousse.", "Amadou")).toBe("Amadou, ton dégradé repousse.");
  });
});

describe("ouverture dans WhatsApp Business", () => {
  const android = "Mozilla/5.0 (Linux; Android 14; SM-A155F) Chrome/131.0 Mobile Safari/537.36";
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1";
  const normal = "https://wa.me/22370123456?text=Salut%20Amadou";

  it("garde le lien WhatsApp habituel quand le réglage est éteint", () => {
    expect(salonWhatsappLink("22370123456", "Salut Amadou", { business: false, userAgent: android })).toBe(normal);
  });
  it("ouvre WhatsApp Business sur Android avec le numéro et le message", () => {
    const link = salonWhatsappLink("22370123456", "Salut Amadou", { business: true, userAgent: android });
    expect(link).toContain("package=com.whatsapp.w4b");
    expect(link).toContain("phone=22370123456");
    expect(link).toContain("text=Salut%20Amadou");
    expect(link).toContain(encodeURIComponent(normal));
  });
  it("ouvre WhatsApp Business sur iPhone avec le numéro et le message", () => {
    expect(salonWhatsappLink("22370123456", "Salut Amadou", { business: true, userAgent: iphone })).toBe(
      "whatsapp://send?phone=22370123456&text=Salut%20Amadou",
    );
  });
  it("garde le lien habituel sur iPhone quand le réglage est éteint, et sur ordinateur", () => {
    expect(salonWhatsappLink("22370123456", "Salut Amadou", { business: false, userAgent: iphone })).toBe(normal);
    const desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36";
    expect(salonWhatsappLink("22370123456", "Salut Amadou", { business: true, userAgent: desktop })).toBe(normal);
  });
});
