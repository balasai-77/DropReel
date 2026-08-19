export type AnalyticsJob = {
  id: number;
  socialAccountId: number | null;
  status: "draft" | "scheduled" | "processing" | "published" | "failed" | "blocked";
  createdAt?: Date;
};

export type GrowthRecommendation = {
  priority: "high" | "medium" | "low";
  title: string;
  rationale: string;
  experiment: string;
  source: "publishing" | "provider_metrics" | "availability";
};

export type AccountAnalyticsSummary = {
  healthScore: number | null;
  metrics: {
    followers: number | null;
    reach: number | null;
    impressions: number | null;
    profileViews: number | null;
  };
  publishing: { total: number; published: number; failed: number; active: number; successRate: number | null };
  availableMetrics: string[];
  recommendations: GrowthRecommendation[];
  dataState: "ready" | "partial" | "unavailable";
  dataMessage: string;
};

export type AnalyticsTrendPoint = { label: string; value: number };
export type ContentPatternSummary = {
  analyzedPosts: number;
  topCaption: string | null;
  topScore: number | null;
  bottomCaption: string | null;
  bottomScore: number | null;
  message: string;
};

function flattenNumbers(value: unknown, out: Record<string, number> = {}, prefix = "") {
  if (typeof value === "number" && Number.isFinite(value)) {
    out[prefix.toLowerCase()] = value;
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => flattenNumbers(item, out, `${prefix}.${index}`));
    return out;
  }
  if (value && typeof value === "object") {
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => flattenNumbers(item, out, prefix ? `${prefix}.${key}` : key));
  }
  return out;
}

function findMetric(values: Record<string, number>, terms: string[]) {
  const entry = Object.entries(values).find(([key]) => terms.some((term) => key === term || key.endsWith(`.${term}`) || key.includes(term)));
  return entry?.[1] ?? null;
}

function collectTimeSeries(value: unknown, result: AnalyticsTrendPoint[] = []): AnalyticsTrendPoint[] {
  if (Array.isArray(value)) {
    const points = value.map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const number = typeof record.value === "number" ? record.value : typeof record.count === "number" ? record.count : null;
      const label = [record.end_time, record.date, record.timestamp, record.time].find((entry) => typeof entry === "string");
      return number !== null && typeof label === "string" ? { label, value: number } : null;
    }).filter((point): point is AnalyticsTrendPoint => point !== null);
    if (points.length >= 2) result.push(...points);
    value.forEach((item) => collectTimeSeries(item, result));
  } else if (value && typeof value === "object") {
    Object.values(value as Record<string, unknown>).forEach((item) => collectTimeSeries(item, result));
  }
  return result;
}

function summarizePostPatterns(posts: Array<{ caption: string; data: Record<string, unknown> }>): ContentPatternSummary {
  const scored = posts.map((post) => {
    const values = flattenNumbers(post.data);
    const score = [findMetric(values, ["engagement"]), findMetric(values, ["reach"]), findMetric(values, ["impressions", "views"]), findMetric(values, ["likes"]), findMetric(values, ["comments"])].filter((value): value is number => value !== null).reduce((sum, value) => sum + value, 0);
    return { ...post, score, hasMetric: Object.keys(values).length > 0 };
  }).filter((post) => post.hasMetric);
  if (!scored.length) return { analyzedPosts: 0, topCaption: null, topScore: null, bottomCaption: null, bottomScore: null, message: "Post-level provider metrics are not available yet. Publish and refresh again to compare content patterns." };
  const ordered = [...scored].sort((a, b) => b.score - a.score);
  const top = ordered[0]!;
  const bottom = ordered.at(-1)!;
  return { analyzedPosts: ordered.length, topCaption: top.caption, topScore: top.score, bottomCaption: bottom.caption, bottomScore: bottom.score, message: "Post comparison uses only the provider metrics that were returned for published Reels." };
}

export function buildAccountAnalytics(input: { jobs: AnalyticsJob[]; providerMetrics?: Record<string, unknown> | null; providerError?: string | null }): AccountAnalyticsSummary {
  const numbers = flattenNumbers(input.providerMetrics ?? {});
  const followers = findMetric(numbers, ["followers", "follower_count"]);
  const reach = findMetric(numbers, ["reach", "accounts_reached"]);
  const impressions = findMetric(numbers, ["impressions", "views"]);
  const profileViews = findMetric(numbers, ["profile_views", "profilevisits"]);
  const total = input.jobs.length;
  const published = input.jobs.filter((job) => job.status === "published").length;
  const failed = input.jobs.filter((job) => job.status === "failed" || job.status === "blocked").length;
  const active = input.jobs.filter((job) => job.status === "scheduled" || job.status === "processing").length;
  const completed = published + failed;
  const successRate = completed ? published / completed : null;
  const availableMetrics = [followers !== null && "Followers", reach !== null && "Reach", impressions !== null && "Impressions", profileViews !== null && "Profile views"].filter(Boolean) as string[];
  const recommendations: GrowthRecommendation[] = [];

  if (failed > 0) recommendations.push({ priority: "high", title: "Resolve delivery failures before scaling output", rationale: `${failed} tracked Reel${failed === 1 ? " is" : "s are"} currently failed or blocked.`, experiment: "Open each failed job, correct the media or provider issue, and republish only after status is ready.", source: "publishing" });
  if (total === 0) recommendations.push({ priority: "high", title: "Create a measurable baseline", rationale: "No completed publishing jobs are available for account-level pattern analysis yet.", experiment: "Publish 5–8 original Reels across two consistent themes, then compare saved performance signals.", source: "publishing" });
  if (successRate !== null && successRate < 0.8) recommendations.push({ priority: "high", title: "Improve publishing reliability", rationale: `Only ${Math.round(successRate * 100)}% of completed jobs reached a published state.`, experiment: "Use the direct-video preflight before scheduling and resolve recurring provider errors before increasing cadence.", source: "publishing" });
  if (active > 0) recommendations.push({ priority: "medium", title: "Preserve a stable test cadence", rationale: `${active} Reel${active === 1 ? " is" : "s are"} scheduled or processing, creating a live performance cohort.`, experiment: "Keep hooks, video length, and posting hour tagged in your content brief so the next review can compare like with like.", source: "publishing" });
  if (reach !== null && profileViews !== null && reach > 0 && profileViews / reach < 0.02) recommendations.push({ priority: "medium", title: "Strengthen profile conversion", rationale: `${Math.round((profileViews / reach) * 1000) / 10}% of recorded reach converted to profile views.`, experiment: "Test a clearer on-screen promise and one direct profile CTA in the final two seconds of your next three Reels.", source: "provider_metrics" });
  if (impressions !== null && reach !== null && impressions / Math.max(reach, 1) > 1.5) recommendations.push({ priority: "low", title: "Develop serial content around repeat viewing", rationale: "Available impressions are materially higher than reach, suggesting repeat exposure or viewing.", experiment: "Turn the strongest topic into a 3-part sequence with a consistent opening format and a next-part CTA.", source: "provider_metrics" });
  if (availableMetrics.length === 0) recommendations.push({ priority: "medium", title: "Enable performance metrics for sharper recommendations", rationale: input.providerError || "The connected provider has not returned account insight metrics yet.", experiment: "Reconnect an eligible Instagram professional account, then refresh analytics after published media begins collecting data.", source: "availability" });
  if (recommendations.length === 0) recommendations.push({ priority: "low", title: "Run one controlled content experiment", rationale: "Core delivery and account metrics are available without a clear blocking signal.", experiment: "Change one variable only—hook style, length, or CTA—across a small cohort and compare the next metric refresh.", source: "provider_metrics" });

  const healthSignals = [successRate === null ? null : Math.round(successRate * 70), availableMetrics.length ? 20 : null, failed ? -Math.min(failed * 10, 30) : 10].filter((value): value is number => value !== null);
  const healthScore = healthSignals.length ? Math.max(0, Math.min(100, healthSignals.reduce((sum, value) => sum + value, 0))) : null;
  const dataState = availableMetrics.length === 4 ? "ready" : availableMetrics.length || total ? "partial" : "unavailable";
  const dataMessage = dataState === "ready" ? "Provider metrics and publishing history are available for this account." : dataState === "partial" ? "Recommendations use the available provider metrics and publishing history; unavailable metrics are not estimated." : "Connect an eligible Instagram professional account and publish content to unlock richer performance analysis.";

  return { healthScore, metrics: { followers, reach, impressions, profileViews }, publishing: { total, published, failed, active, successRate }, availableMetrics, recommendations, dataState, dataMessage };
}

export function buildDeepAccountAnalytics(input: {
  jobs: AnalyticsJob[];
  providerMetrics?: Record<string, unknown> | null;
  providerError?: string | null;
  postAnalytics: Array<{ caption: string; data: Record<string, unknown> }>;
}) {
  const summary = buildAccountAnalytics(input);
  const trend = collectTimeSeries(input.providerMetrics ?? []).slice(-14);
  const contentPatterns = summarizePostPatterns(input.postAnalytics);
  return { ...summary, trend, contentPatterns };
}
