import { describe, expect, it } from "vitest";

import { parseScannedCode } from "@/lib/scan";

describe("scan du QR code d'un client dans l'espace salon", () => {
  it("lit le code dans le QR personnel du client", () => {
    expect(parseScannedCode("https://m5barber.lovable.app/admin?client=P2BLEA")).toBe("P2BLEA");
  });
  it("lit le code dans le lien de la carte et dans un code seul", () => {
    expect(parseScannedCode("https://m5barber.lovable.app/carte/p2blea")).toBe("P2BLEA");
    expect(parseScannedCode(" p2blea ")).toBe("P2BLEA");
  });
  it("refuse un QR code qui n'est pas une carte (QR d'inscription, autre site)", () => {
    expect(parseScannedCode("https://m5barber.lovable.app/inscription")).toBeNull();
    expect(parseScannedCode("https://example.com/")).toBeNull();
    expect(parseScannedCode("bonjour tout le monde")).toBeNull();
  });
});
