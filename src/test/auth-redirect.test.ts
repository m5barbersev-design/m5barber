import { describe, expect, it } from "vitest";

import { salonTargetFromSearch } from "@/lib/auth-redirect";

describe("QR code: garder la carte à travers la connexion", () => {
  it("conserve le code client vers /admin", () => {
    expect(salonTargetFromSearch({ client: "M5-1234" })).toEqual({
      to: "/admin",
      search: { q: "M5-1234" },
    });
  });

  it("ignore un code vide ou non textuel", () => {
    expect(salonTargetFromSearch({ client: "  " })).toEqual({ to: "/admin", search: {} });
    expect(salonTargetFromSearch({ client: 42 })).toEqual({ to: "/admin", search: {} });
    expect(salonTargetFromSearch({})).toEqual({ to: "/admin", search: {} });
  });

  it("limite la longueur du code pour éviter une URL absurde", () => {
    const target = salonTargetFromSearch({ client: "x".repeat(100) });
    expect(target.search.q).toHaveLength(60);
  });
});
