import { describe, expect, it } from "vitest";

import { needsReminder, remindersSent } from "@/lib/loyalty";

const now = new Date("2026-12-20T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

// Mirrors public.unmark_reminded: clear the two fields owned by mark_reminded.
function unmark<T extends { last_reminder_at: string | null; reminder_count: number }>(
  c: T,
): Omit<T, "last_reminder_at" | "reminder_count"> & { last_reminder_at: null; reminder_count: number } {
  return { ...c, last_reminder_at: null, reminder_count: 0 };
}

describe("annuler une relance", () => {
  const afterFirst = {
    last_visit_at: daysAgo(20),
    created_at: daysAgo(90),
    last_reminder_at: daysAgo(1),
    reminder_count: 1,
  };

  it("repropose la relance après annulation", () => {
    expect(needsReminder(afterFirst, 15, now)).toBe(false);
    expect(needsReminder(unmark(afterFirst), 15, now)).toBe(true);
  });

  it("remet le compteur à zéro sans toucher à la date de visite", () => {
    const clean = unmark(afterFirst);
    expect(clean.last_reminder_at).toBeNull();
    expect(clean.reminder_count).toBe(0);
    expect(clean.last_visit_at).toBe(afterFirst.last_visit_at);
    expect(remindersSent(clean)).toBe(0);
  });
});
