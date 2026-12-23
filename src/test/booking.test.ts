import { describe, expect, it } from "vitest";

import { appointmentLabel, bookingDays } from "@/lib/booking";

describe("prise de rendez-vous", () => {
  const wednesday = new Date("2026-12-23T19:24:00Z");

  it("propose aujourd'hui et les 14 jours suivants, sans les jours fermés", () => {
    const days = bookingDays([1, 2, 3, 4, 5, 6], wednesday);
    expect(days[0]).toBe("2026-12-23");
    expect(days.at(-1)).toBe("2027-01-06");
    expect(days).not.toContain("2026-12-27");
    expect(days).not.toContain("2027-01-03");
    expect(days).toHaveLength(13);
  });

  it("ne propose rien quand le salon est fermé tous les jours", () => {
    expect(bookingDays([], wednesday)).toEqual([]);
  });

  it("affiche le rendez-vous à l'heure du salon", () => {
    expect(appointmentLabel("2026-12-24T09:30:00+00:00")).toBe("jeudi 24 décembre à 09:30");
  });
});
