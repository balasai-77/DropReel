import { describe, expect, it } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const llmMocks = vi.hoisted(() => ({ invokeLLM: vi.fn() }));
vi.mock("./_core/llm", () => llmMocks);

import { AnalyticsAiService, createAnalyticsFallback } from "./analyticsAiService";

const sampleAnalytics = {
  healthScore: 72,
  metrics: { followers: 1200, reach: 4000, impressions: 7000, profileViews: 40 },
  publishing: { total: 2, published: 1, failed: 1, active: 0, successRate: 0.5 },
  availableMetrics: ["Followers", "Reach", "Impressions", "Profile views"],
  dataState: "ready" as const,
  dataMessage: "Provider metrics are available.",
  recommendations: [{ priority: "high" as const, title: "Resolve delivery failures", rationale: "One job failed.", experiment: "Fix the error.", source: "publishing" as const }],
};

beforeEach(() => vi.clearAllMocks());

describe("analytics AI fallback", () => {
  it("keeps recommendations grounded in available account data when a model response is unavailable", () => {
    const plan = createAnalyticsFallback({
      healthScore: null,
      metrics: { followers: null, reach: null, impressions: null, profileViews: null },
      publishing: { total: 0, published: 0, failed: 0, active: 0, successRate: null },
      availableMetrics: [],
      dataState: "unavailable",
      dataMessage: "No provider insights are available.",
      recommendations: [{ priority: "high", title: "Create a measurable baseline", rationale: "No completed jobs.", experiment: "Publish five Reels.", source: "publishing" }],
    });

    expect(plan.summary).toContain("No provider insights");
    expect(plan.recommendations[0]?.title).toBe("Create a measurable baseline");
    expect(plan.dataNotes[0]).toMatch(/No provider performance metrics/i);
  });

  it("returns validated structured growth recommendations from the server-side model response", async () => {
    llmMocks.invokeLLM.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({
      summary: "Delivery reliability is the first opportunity before increasing posting volume.",
      recommendations: [{ priority: "high", title: "Fix failed delivery", rationale: "One tracked job did not publish.", experiment: "Resolve the provider error, then retry with a verified direct video URL." }],
      dataNotes: ["Available metrics: Followers, Reach, Impressions, Profile views."],
    }) } }] });

    const plan = await new AnalyticsAiService().generateGrowthPlan(sampleAnalytics);

    expect(plan.summary).toContain("Delivery reliability");
    expect(plan.recommendations[0]?.priority).toBe("high");
    expect(llmMocks.invokeLLM).toHaveBeenCalledWith(expect.objectContaining({ model: "gpt-5-mini", response_format: expect.any(Object) }));
  });
});
