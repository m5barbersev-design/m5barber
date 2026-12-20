export type SalonTarget = { to: "/admin"; search?: { client: string } };

/**
 * The card QR code points to /admin?client=<code>. When the manager is not
 * signed in, that parameter must survive the /auth round trip.
 */
export function salonTargetFromSearch(search: Record<string, unknown>): SalonTarget {
  const client = typeof search["client"] === "string" ? search["client"].trim() : "";
  return client ? { to: "/admin", search: { client: client.slice(0, 60) } } : { to: "/admin" };
}
