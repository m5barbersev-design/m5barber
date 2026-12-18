/** Digits only, without a leading "00" international prefix. */
function digits(input: string): string {
  const d = input.replace(/\D/g, "");
  return d.startsWith("00") ? d.slice(2) : d;
}

/**
 * Turns what a person typed into the number stored for a customer:
 * digits only, with the salon's country code in front of local numbers.
 */
export function normalizePhone(input: string, countryCode: string): string {
  const raw = input.trim();
  const international = raw.startsWith("+") || raw.replace(/\D/g, "").startsWith("00");
  let n = digits(raw);
  if (!countryCode || international) return n;
  n = n.replace(/^0+/, "");
  const alreadyHasCode = n.startsWith(countryCode) && n.length >= countryCode.length + 7;
  return alreadyHasCode ? n : countryCode + n;
}

/**
 * Every way the same number may have been stored (with or without the
 * country code, with or without a leading zero), so a card is found
 * whatever format the customer types.
 */
export function phoneCandidates(input: string, countryCode: string): string[] {
  const d = digits(input.trim());
  const stripped = d.replace(/^0+/, "");
  const out = new Set<string>([d, stripped, normalizePhone(input, countryCode)]);
  if (countryCode) {
    out.add(countryCode + stripped);
    if (stripped.startsWith(countryCode)) {
      const national = stripped.slice(countryCode.length);
      out.add(national);
      out.add("0" + national);
    }
  }
  return [...out].filter((n) => n.length >= 6);
}

export function isValidPhone(normalized: string): boolean {
  return /^[0-9]{6,15}$/.test(normalized);
}
