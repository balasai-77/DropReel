import { describe, expect, it } from "vitest";
import { buildAccountAnalytics, buildDeepAccountAnalytics } from "./analyticsEngine";

describe("account analytics engine", () => {
  it("uses available provider data and published job states to prioritize actionable account improvements", () => {
    const result = buildAccountAnalytics({
      jobs: [{ id: 1, socialAccountId: 2, status: "published" }, { id: 2, socialAccountId: 2, status: "failed" }],
      providerMetrics: { followers: 1200, reach: 4000, impressions: 7000, profile_views: 40 },
    });

    expect(result.metrics.followers).toBe(1200);
    expect(result.publishing.successRate).toBe(0.5);
    expect(result.recommendations.some((item) => item.title.includes("Resolve delivery failures"))).toBe(true);
    expect(result.recommendations.some((item) => item.title.includes("Strengthen profile conversion"))).toBe(true);
  });

  it("does not fabricate missing metrics and gives a clear availability recommendation", () => {
    const result = buildAccountAnalytics({ jobs: [], providerMetrics: null, providerError: "Insights are unavailable for this profile." });

    expect(result.dataState).toBe("unavailable");
    expect(result.metrics.reach).toBeNull();
    expect(result.recommendations.some((item) => item.source === "availability")).toBe(true);
  });

  it("extracts returned time-series points and identifies top and bottom post patterns without estimating missing posts", () => {
    const result = buildDeepAccountAnalytics({
      jobs: [{ id: 1, socialAccountId: 2, status: "published" }],
      providerMetrics: { reach: { values: [{ end_time: "2026-01-01", value: 100 }, { end_time: "2026-01-02", value: 160 }] } },
      postAnalytics: [
        { caption: "Strong hook", data: { engagement: 20, reach: 200 } },
        { caption: "Weak hook", data: { engagement: 2, reach: 40 } },
      ],
    });

    expect(result.trend).toEqual([{ label: "2026-01-01", value: 100 }, { label: "2026-01-02", value: 160 }]);
    expect(result.contentPatterns).toMatchObject({ analyzedPosts: 2, topCaption: "Strong hook", bottomCaption: "Weak hook" });
  });
});
