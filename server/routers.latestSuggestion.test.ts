import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const dbMocks = vi.hoisted(() => ({
  addConnectedAccount: vi.fn(),
  createAiSuggestion: vi.fn(),
  createMediaAsset: vi.fn(),
  createPublishingJob: vi.fn(),
  getAiProfileForUser: vi.fn(),
  getConnectedAccountForUser: vi.fn(),
  getLatestAiSuggestion: vi.fn(),
  getMediaAssetForUser: vi.fn(),
  getOrCreateDefaultAiProfile: vi.fn(),
  listAiProfiles: vi.fn(),
  listConnectedAccounts: vi.fn(),
  listMediaAssets: vi.fn(),
  listPublishingJobs: vi.fn(),
  saveAiProfile: vi.fn(),
  updateMediaAssetStatus: vi.fn(),
  updatePublishingJobStatus: vi.fn(),
  upsertConnectedAccount: vi.fn(),
}));
const uploadMocks = vi.hoisted(() => ({
  getInstagramReadiness: vi.fn(),
  isConfigured: vi.fn(() => true),
  submitReel: vi.fn(),
  getRequestStatus: vi.fn(),
}));

vi.mock("./db", () => dbMocks);
vi.mock("./uploadPost", () => ({
  mapProviderStatus: vi.fn(),
  providerProfileUsername: (userId: number) => `dropreel_${userId}`,
  uploadPostService: uploadMocks,
}));

import { appRouter } from "./routers";

function createContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "editor-test-user",
      name: "Creator",
      email: "creator@example.com",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("workspace.latestSuggestion", () => {
  it("sanitizes a legacy rights disclaimer before returning content to the editor", async () => {
    dbMocks.getLatestAiSuggestion.mockResolvedValue({
      id: 7,
      mediaAssetId: 9,
      userId: 1,
      aiProfileId: 3,
      caption: "Suggestion only: I have not watched the original Instagram video. Source attribution must be retained.",
      hook: "Suggestion only",
      hashtags: ["#old"],
      cta: "Follow for more",
      createdAt: new Date(),
    });
    dbMocks.getMediaAssetForUser.mockResolvedValue({
      id: 9,
      sourceTitle: "Five productivity hacks",
      sourceDescription: null,
      sourcePlatform: "instagram",
      userTopic: "Five productivity hacks for busy creators",
    });
    dbMocks.getOrCreateDefaultAiProfile.mockResolvedValue({
      tone: "Casual",
      captionLength: "Medium",
      language: "English",
      emojiUsage: "Light",
      hashtagStrategy: "Balanced",
      audience: null,
      brandVoice: null,
      ctaPreference: "Save",
      customInstructions: null,
    });

    const caller = appRouter.createCaller(createContext());
    const result = await caller.workspace.latestSuggestion({ mediaAssetId: 9 });

    expect(result?.caption).toContain("Five productivity hacks");
    expect(result?.caption).not.toMatch(/suggestion only|source attribution|not watched/i);
    expect(result?.hook).not.toMatch(/suggestion only/i);
    expect(result?.hashtags.length).toBeGreaterThan(0);
    expect(result?.cta).toBe("Save this for your next content session.");
  });
});

describe("workspace.providerReadiness", () => {
  it("returns a clear not-connected state through the same API boundary used by the client", async () => {
    uploadMocks.getInstagramReadiness.mockResolvedValue({
      ready: false,
      account: null,
      reason: "Instagram is not connected yet. Complete the secure Upload-Post connection flow.",
    });

    const caller = appRouter.createCaller(createContext());
    const readiness = await caller.workspace.providerReadiness();
    const sync = await caller.workspace.syncInstagramConnection();

    expect(readiness.ready).toBe(false);
    expect(readiness.reason).toContain("not connected");
    expect(sync).toMatchObject({ connected: false, account: null, reason: expect.stringContaining("not connected") });
  });

  it("returns an actionable provider preflight failure through the publish API boundary", async () => {
    dbMocks.getMediaAssetForUser.mockResolvedValue({ id: 9, sourceUrl: "https://www.instagram.com/reel/abc123/" });
    dbMocks.getConnectedAccountForUser.mockResolvedValue({ id: 4, providerUserId: "dropreel_1", connectionStatus: "connected" });
    uploadMocks.isConfigured.mockReturnValue(true);
    uploadMocks.submitReel.mockRejectedValue(new Error("Publishing requires a publicly reachable direct video URL ending in .mp4, .mov, or .webm."));

    const caller = appRouter.createCaller(createContext());

    await expect(caller.workspace.publish({
      mediaAssetId: 9,
      socialAccountId: 4,
      videoUrl: "https://example.com/reel.mp4",
      caption: "A usable caption",
      rightsConfirmed: true,
      timezone: "UTC",
    })).rejects.toThrow("direct video URL");
  });
});
