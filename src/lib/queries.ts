import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { getCard, getSalon } from "./public.functions";

export const salonQuery = queryOptions({
  queryKey: ["salon"],
  queryFn: () => getSalon(),
});

export const cardQuery = (code: string) =>
  queryOptions({
    queryKey: ["card", code],
    queryFn: async () => {
      const card = await getCard({ data: { code } });
      if (!card) throw notFound();
      return card;
    },
  });
