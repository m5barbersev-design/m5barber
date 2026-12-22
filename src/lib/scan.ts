const CARD_CODE = /^[A-Z0-9]{4,12}$/;

/**
 * Card code held by a scanned QR code: the customer's personal QR
 * (/admin?client=CODE), a card link (/carte/CODE) or the bare code.
 * Null for any other QR code, such as the salon's sign-up one.
 */
export function parseScannedCode(text: string): string | null {
  const raw = text.trim();
  let candidate = raw;
  try {
    const url = new URL(raw);
    const fromCard = /^\/carte\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    candidate = url.searchParams.get("client") ?? (fromCard ? decodeURIComponent(fromCard) : "");
  } catch {
    // Not a link: the text itself may be the code.
  }
  const code = candidate.trim().toUpperCase();
  return CARD_CODE.test(code) ? code : null;
}
