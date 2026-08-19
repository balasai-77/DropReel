import { describe, expect, it } from "vitest";
import { ensureDefaultAiProfile } from "./aiProfilePersistence";
import { recordProviderPublishingJob } from "./publishingJobPersistence";

describe("persistence adapters", () => {
  it("persists a default profile with auto-suggest enabled exactly once", async () => {
    let saved: { userId: number; autoSuggest: boolean; name: string } | undefined;
    const repository = {
      findDefault: async () => saved,
      createDefault: async (values: typeof saved extends never ? never : NonNullable<typeof saved>) => {
        saved = values;
        return values;
      },
    };
    const first = await ensureDefaultAiProfile(42, repository);
    const second = await ensureDefaultAiProfile(42, repository);
    expect(first.autoSuggest).toBe(true);
    expect(second).toBe(first);
    expect(saved?.name).toBe("Personal Creator");
  });

  it("records a provider job and marks its source media as queued", async () => {
    const calls: string[] = [];
    const job = await recordProviderPublishingJob({
      userId: 7,
      mediaAssetId: 9,
      socialAccountId: 11,
      provider: "upload-post",
      providerRequestId: "req_123",
      status: "processing",
      caption: "Caption",
      scheduledFor: null,
      timezone: "UTC",
      rightsConfirmed: true,
      publishUrl: null,
      providerResponse: { request_id: "req_123" },
    }, {
      createJob: async (values) => { calls.push(`job:${values.providerRequestId}`); return { id: 1, ...values }; },
      markMediaQueued: async (assetId, userId) => { calls.push(`queue:${assetId}:${userId}`); },
    });
    expect(job.id).toBe(1);
    expect(calls).toEqual(["job:req_123", "queue:9:7"]);
  });
});
