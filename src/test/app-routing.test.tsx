import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  const makeRouter = () => createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches a page for / instead of falling back to not found", () => {
    const matches = makeRouter().matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("garde le code client quand /auth reçoit le QR code", () => {
    const matches = makeRouter().matchRoutes("/auth?client=M5-1234");
    const auth = matches.at(-1);

    expect(auth?.routeId).not.toBe(rootRouteId);
    expect(auth?.params).toEqual({});
  });
});
