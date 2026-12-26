import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  bookSlot,
  cancelBooking,
  fetchBooking,
  fetchCardByCode,
  fetchCardCodeByPhone,
  fetchSalon,
  fetchSlots,
  registerCustomer,
} from "./public.server";

// Public by design: customers have no account. Each function returns only
// what one loyalty card shows, never the customer list.

export const getSalon = createServerFn({ method: "GET" }).handler(async () => fetchSalon());

export const getCard = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ code: z.string().trim().min(4).max(12) }).parse(d))
  .handler(async ({ data }) => fetchCardByCode(data.code));

export const findCardByPhone = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().trim().min(6).max(25) }).parse(d))
  .handler(async ({ data }) => ({ code: await fetchCardCodeByPhone(data.phone) }));

export const register = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        firstName: z.string().trim().min(1).max(60),
        phone: z.string().trim().min(6).max(25),
        referralCode: z.string().trim().max(12),
      })
      .parse(d),
  )
  .handler(async ({ data }) => registerCustomer(data));

const cardCode = z.string().trim().min(4).max(12);

// Booking is tied to one card code, like the card itself: a customer sees
// only their own appointment, and for the others only whether a slot is free.
export const getBooking = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ code: cardCode }).parse(d))
  .handler(async ({ data }) => fetchBooking(data.code));

export const getSlots = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse(d))
  .handler(async ({ data }) => fetchSlots(data.day));

export const bookAppointment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: cardCode, startsAt: z.iso.datetime({ offset: true }), trap: z.string().max(200).default("") }).parse(d))
  .handler(async ({ data }) => bookSlot(data.code, data.startsAt, data.trap));

export const cancelAppointment = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: cardCode }).parse(d))
  .handler(async ({ data }) => cancelBooking(data.code));
