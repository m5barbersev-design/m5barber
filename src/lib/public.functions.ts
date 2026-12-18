import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  fetchCardByCode,
  fetchCardCodeByPhone,
  fetchSalon,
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
