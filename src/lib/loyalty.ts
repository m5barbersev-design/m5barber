const DAY_MS = 86_400_000;

export function daysSince(dateIso: string | null, now: Date): number | null {
  if (!dateIso) return null;
  return Math.floor((now.getTime() - new Date(dateIso).getTime()) / DAY_MS);
}

/**
 * A customer is due a reminder once the salon's delay has passed since the
 * last visit, or since sign-up for someone who never came.
 */
export function needsReminder(
  customer: { last_visit_at: string | null; created_at: string },
  reminderDays: number,
  now: Date,
): boolean {
  const days = daysSince(customer.last_visit_at ?? customer.created_at, now);
  return days !== null && days >= reminderDays;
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
