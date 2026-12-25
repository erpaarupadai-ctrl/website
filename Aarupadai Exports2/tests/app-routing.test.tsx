import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

describe("App routing", () => {
  const createTestRouter = () =>
    createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  const expectedRoutes = [
    ["/", "/"],
    ["/cutting", "/cutting/"],
    ["/cutting/create", "/cutting/create"],
    ["/cutting/jobs", "/cutting/jobs"],
    ["/cutting/voucher", "/cutting/voucher"],
    ["/checking", "/checking"],
    ["/packing", "/packing"],
    ["/articles", "/articles"],
    ["/article", "/article"],
    ["/stitching", "/stitching/"],
    ["/stitching/job-order", "/stitching/job-order"],
    ["/stitching/issued", "/stitching/issued"],
    ["/stitching/received", "/stitching/received"],
    ["/stitching/voucher", "/stitching/voucher"],
    ["/stitching/job-order-issue-status", "/stitching/job-order-issue-status"],
    ["/stitching/stitching", "/stitching/stitching"],
  ] as const;

  for (const [path, expectedRouteId] of expectedRoutes) {
    it(`matches ${path} to ${expectedRouteId}`, () => {
      const router = createTestRouter();
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).toBe(expectedRouteId);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    });
  }

  it("falls back to root not found for unknown routes", () => {
    const router = createTestRouter();
    const matches = router.matchRoutes("/does-not-exist");
    expect(matches.at(-1)?.routeId).toBe(rootRouteId);
  });
});
