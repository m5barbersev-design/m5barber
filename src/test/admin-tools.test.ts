import { describe, expect, it } from "vitest";

import type { Customer } from "@/lib/admin";

type Row = Pick<Customer, "id" | "card_code">;

/** Same resolution as AdminPage.openCard: dialog by id, otherwise by QR filter. */
function resolveOpen(row: Row, list: Row[]) {
  const match = list.find((c) => c.id === row.id);
  return match ? { dialog: match.id } : { qrSearch: { client: row.card_code } };
}

describe("ouverture d'une carte depuis le tableau de bord", () => {
  const loaded: Row[] = [
    { id: "a", card_code: "M5-AAA" },
    { id: "b", card_code: "M5-BBB" },
  ];

  it("ouvre la fiche client si la carte est déjà dans la liste", () => {
    expect(resolveOpen(loaded[1]!, loaded)).toEqual({ dialog: "b" });
  });

  it("retombe sur la recherche QR si la carte est hors liste", () => {
    expect(resolveOpen({ id: "c", card_code: "M5-CCC" }, loaded)).toEqual({
      qrSearch: { client: "M5-CCC" },
    });
  });
});
