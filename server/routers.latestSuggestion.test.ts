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
}));

vi.mock("./db", () => dbMocks);
vi.mock("./uploadPost", () => ({
  mapProviderStatus: vi.fn(),
  uploadPostService: { isConfigured: () => true, submitReel: vi.fn(), getRequestStatus: vi.fn() },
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
