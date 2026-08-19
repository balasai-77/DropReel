import { z } from "zod";
import type { AccountAnalyticsSummary, GrowthRecommendation } from "./analyticsEngine";
import { invokeLLM } from "./_core/llm";

const aiRecommendationSchema = z.object({
  priority: z.enum(["high", "medium", "low"]),
  title: z.string().min(4).max(120),
  rationale: z.string().min(12).max(400),
  experiment: z.string().min(12).max(500),
});

export const analyticsGrowthPlanSchema = z.object({
  summary: z.string().min(20).max(500),
  recommendations: z.array(aiRecommendationSchema).min(1).max(4),
  dataNotes: z.array(z.string().min(4).max(240)).max(4),
});

export type AnalyticsGrowthPlan = z.infer<typeof analyticsGrowthPlanSchema>;

function sourceRecommendations(analytics: AccountAnalyticsSummary): GrowthRecommendation[] {
  return analytics.recommendations.slice(0, 4);
}

export function createAnalyticsFallback(analytics: AccountAnalyticsSummary): AnalyticsGrowthPlan {
  return {
    summary: analytics.dataMessage,
    recommendations: sourceRecommendations(analytics).map(({ priority, title, rationale, experiment }) => ({ priority, title, rationale, experiment })),
    dataNotes: analytics.availableMetrics.length ? [`Available metrics: ${analytics.availableMetrics.join(", ")}.`] : ["No provider performance metrics are available yet; recommendations use publishing history only."],
  };
}

export class AnalyticsAiService {
  async generateGrowthPlan(analytics: AccountAnalyticsSummary): Promise<AnalyticsGrowthPlan> {
    const input = {
      healthScore: analytics.healthScore,
      metrics: analytics.metrics,
      publishing: analytics.publishing,
      availableMetrics: analytics.availableMetrics,
      dataState: analytics.dataState,
      dataMessage: analytics.dataMessage,
      existingSignals: sourceRecommendations(analytics),
    };
    try {
      const response = await invokeLLM({
        model: "gpt-5-mini",
        messages: [
          { role: "system", content: "You are a precise Instagram growth analyst. Return only JSON matching the schema. Use only the supplied analytics. Do not invent metric values, performance trends, or video-specific facts. Recommend experiments, not guaranteed virality outcomes. When data is unavailable, state the limit and recommend an ethical way to collect a useful baseline." },
          { role: "user", content: JSON.stringify(input) },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "analytics_growth_plan",
            strict: true,
            schema: {
              type: "object",
              properties: {
                summary: { type: "string" },
                recommendations: {
                  type: "array",
                  minItems: 1,
                  maxItems: 4,
                  items: {
                    type: "object",
                    properties: {
                      priority: { type: "string", enum: ["high", "medium", "low"] },
                      title: { type: "string" },
                      rationale: { type: "string" },
                      experiment: { type: "string" },
                    },
                    required: ["priority", "title", "rationale", "experiment"],
                    additionalProperties: false,
                  },
                },
                dataNotes: { type: "array", maxItems: 4, items: { type: "string" } },
              },
              required: ["summary", "recommendations", "dataNotes"],
              additionalProperties: false,
            },
          },
        },
      });
      const raw = response.choices[0]?.message?.content;
      if (typeof raw !== "string") return createAnalyticsFallback(analytics);
      return analyticsGrowthPlanSchema.parse(JSON.parse(raw));
    } catch {
      return createAnalyticsFallback(analytics);
    }
  }
}

export const analyticsAiService = new AnalyticsAiService();
