const DAY_MS = 86_400_000;

export function daysSince(dateIso: string | null, now: Date): number | null {
  if (!dateIso) return null;
  return Math.floor((now.getTime() - new Date(dateIso).getTime()) / DAY_MS);
}

type ReminderFields = {
  last_visit_at: string | null;
  created_at: string;
  last_reminder_at?: string | null;
  reminder_count?: number;
};

/** A second reminder is offered this many days after the first; none after that. */
export const SECOND_REMINDER_DAYS = 3;
export const MAX_REMINDERS = 2;

/** Reminders already sent for the current absence. */
export function remindersSent(customer: ReminderFields): number {
  return remindedSinceVisit(customer) ? Math.max(customer.reminder_count ?? 1, 1) : 0;
}

/** True once a reminder was sent after the last visit (or sign-up for someone who never came). */
export function remindedSinceVisit(customer: ReminderFields): boolean {
  if (!customer.last_reminder_at) return false;
  const since = customer.last_visit_at ?? customer.created_at;
  return new Date(customer.last_reminder_at).getTime() > new Date(since).getTime();
}

/** Days without a visit, counted from sign-up for someone who never came. */
export function daysAbsent(customer: ReminderFields, now: Date): number {
  return daysSince(customer.last_visit_at ?? customer.created_at, now) ?? 0;
}

/**
 * A customer is due a first reminder once the salon's delay has passed since
 * the last visit (or since sign-up for someone who never came), a second one
 * a few days after the first, and nothing more until they come back.
 */
export function needsReminder(customer: ReminderFields, reminderDays: number, now: Date): boolean {
  if (daysAbsent(customer, now) < reminderDays) return false;
  const sent = remindersSent(customer);
  if (sent === 0) return true;
  if (sent >= MAX_REMINDERS) return false;
  const sinceReminder = daysSince(customer.last_reminder_at ?? null, now);
  return sinceReminder !== null && sinceReminder >= SECOND_REMINDER_DAYS;
}

/** "Relancé il y a 3 j" for reminders sent since the last visit, otherwise null. */
export function reminderLabel(customer: ReminderFields, now: Date): string | null {
  const sent = remindersSent(customer);
  if (sent === 0) return null;
  const days = daysSince(customer.last_reminder_at ?? null, now) ?? 0;
  const when = days <= 0 ? "aujourd'hui" : `il y a ${days} j`;
  return sent === 1 ? `Relancé ${when}` : `Relancé ${sent} fois · dernière ${when}`;
}

/** Start of the period before which a customer is due a reminder. */
export function reminderCutoff(reminderDays: number, now: Date): string {
  return new Date(now.getTime() - reminderDays * DAY_MS).toISOString();
}

export function fillMessage(template: string, firstName: string): string {
  return template.replaceAll("{prenom}", firstName);
}

export function whatsappLink(phone: string | null, text: string): string {
  return `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
}

export function isAndroid(userAgent: string): boolean {
  return /android/i.test(userAgent);
}

export function isIOS(userAgent: string): boolean {
  return /iphone|ipad|ipod/i.test(userAgent);
}

/**
 * Link the salon uses to write to a customer. With the WhatsApp Business
 * setting on, an Android phone is sent straight to the Business app (it falls
 * back to the normal link when that app is missing). On an iPhone holding both
 * apps, the wa.me link opens WhatsApp Messenger while the whatsapp:// link
 * opens WhatsApp Business, so the setting switches to that one. Other devices
 * keep the normal link.
 */
export function salonWhatsappLink(
  phone: string | null,
  text: string,
  options: { business: boolean; userAgent: string },
): string {
  const normal = whatsappLink(phone, text);
  if (!options.business || !phone) return normal;
  const query = `phone=${phone}&text=${encodeURIComponent(text)}`;
  if (isAndroid(options.userAgent)) {
    return (
      `intent://send?${query}` +
      `#Intent;scheme=whatsapp;package=com.whatsapp.w4b;S.browser_fallback_url=${encodeURIComponent(normal)};end`
    );
  }
  if (isIOS(options.userAgent)) return `whatsapp://send?${query}`;
  return normal;
}

export function lastVisitLabel(
  customer: { last_visit_at: string | null; created_at: string },
  now: Date,
): string {
  const days = daysSince(customer.last_visit_at, now);
  if (days === null) {
    const since = daysSince(customer.created_at, now) ?? 0;
    return since === 0 ? "Jamais venu · inscrit aujourd'hui" : `Jamais venu · inscrit il y a ${since} j`;
  }
  if (days === 0) return "Dernière visite aujourd'hui";
  return `Dernière visite il y a ${days} j`;
}
