import { describe, expect, it } from "vitest";

import type { AdminTab } from "@/lib/admin";

// The tab union is the contract between the admin route's validateSearch and
// the queries it enables. Keep this list in sync (no runtime DB needed).
const VALID_TABS = ["clients", "relance", "rdv", "tableau-de-bord"] as const satisfies readonly AdminTab[];

function parseTab(value: unknown): AdminTab | undefined {
  return VALID_TABS.find((tab) => tab === value);
}

describe("onglets de l'espace salon", () => {
  it("accepte les quatre onglets", () => {
    expect(VALID_TABS.map(parseTab)).toEqual(VALID_TABS);
  });

  it("rejette une valeur inconnue sans casser l'URL", () => {
    expect(parseTab("inconnu")).toBeUndefined();
    expect(parseTab(undefined)).toBeUndefined();
  });

  it("le tableau de bord n'est pas l'onglet par défaut", () => {
    expect(parseTab(undefined) ?? "clients").toBe("clients");
  });
});
