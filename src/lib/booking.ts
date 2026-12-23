// The salon is in Bamako, which is on UTC all year: opening hours and days
// are read in that time zone, wherever the phone is.
export const SALON_TZ = "Africa/Bamako";

/** A customer can book from today up to this many days ahead (same limit in the database). */
export const BOOKING_DAYS_AHEAD = 14;

/** Days ("YYYY-MM-DD") a customer can pick. `openDays` uses 1 = Monday … 7 = Sunday. */
export function bookingDays(openDays: readonly number[], now: Date, ahead = BOOKING_DAYS_AHEAD): string[] {
  const days: string[] = [];
  for (let i = 0; i <= ahead; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
    if (openDays.includes(d.getUTCDay() || 7)) days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

const noon = (day: string) => new Date(`${day}T12:00:00Z`);

/** "jeu." and "24" for a day button. */
export function dayParts(day: string): { weekday: string; date: string } {
  return {
    weekday: new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" }).format(noon(day)),
    date: new Intl.DateTimeFormat("fr-FR", { day: "numeric", timeZone: "UTC" }).format(noon(day)),
  };
}

/** "jeudi 24 décembre" */
export function dayLabel(dateIso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: SALON_TZ,
  }).format(new Date(dateIso));
}

/** "09:30" */
export function timeLabel(dateIso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: SALON_TZ }).format(
    new Date(dateIso),
  );
}

/** "jeudi 24 décembre à 09:30" */
export function appointmentLabel(dateIso: string): string {
  return `${dayLabel(dateIso)} à ${timeLabel(dateIso)}`;
}
