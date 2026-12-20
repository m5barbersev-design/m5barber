import { describe, expect, it } from "vitest";

import { salonTargetFromSearch } from "@/lib/auth-redirect";

describe("QR code: garder la carte à travers la connexion", () => {
  it("conserve le code client vers /admin", () => {
    expect(salonTargetFromSearch({ client: "M5-1234" })).toEqual({
      to: "/admin",
      search: { client: "M5-1234" },
    });
  });

  it("ignore un code vide ou non textuel", () => {
    expect(salonTargetFromSearch({ client: "  " })).toEqual({ to: "/admin" });
    expect(salonTargetFromSearch({ client: 42 })).toEqual({ to: "/admin" });
    expect(salonTargetFromSearch({})).toEqual({ to: "/admin" });
  });

  it("limite la longueur du code pour éviter une URL absurde", () => {
    const target = salonTargetFromSearch({ client: "x".repeat(100) });
    expect(target.search?.client).toHaveLength(60);
  });
});
