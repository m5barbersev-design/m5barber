export type SalonTarget = { to: "/admin"; search: { q?: string } };

/**
 * The card QR code points to /admin?client=<code>. When the manager is not
 * signed in, that parameter must survive the /auth round trip.
 */
export function salonTargetFromSearch(search: Record<string, unknown>): SalonTarget {
  const client = typeof search["client"] === "string" ? search["client"].trim() : "";
  // The salon space searches with `q`; a scanned code becomes that search.
  return { to: "/admin", search: client ? { q: client.slice(0, 60) } : {} };
}
