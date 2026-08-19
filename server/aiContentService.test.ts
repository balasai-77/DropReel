import { describe, expect, it } from "vitest";
import { contentPackageSchema, createUsefulFallbackPackage, hasDisclaimerContent, normalizeContentPackage } from "./aiContentService";

describe("AI content response validation", () => {
  it("accepts a user-editable structured content package", () => {
    const result = contentPackageSchema.parse({
      caption: "Five practical workflow ideas for your next focused week.",
      hook: "Try one of these today.",
      hashtags: ["#productivity", "#workflow", "#creatortips"],
      cta: "Save this for your next planning session.",
    });
    expect(result.hashtags).toHaveLength(3);
  });

  it("rejects an unsafe or malformed non-hashtag response", () => {
    expect(() => contentPackageSchema.parse({ caption: "Caption", hook: "Hook", hashtags: ["workflow"], cta: "CTA" })).toThrow();
  });

  const context = {
    title: "Five productivity hacks",
    sourcePlatform: "instagram" as const,
    userTopic: "Five productivity hacks for busy creators",
    preferences: { tone: "Casual", captionLength: "Medium", language: "English", emojiUsage: "Light", hashtagStrategy: "Balanced", ctaPreference: "Save" },
  };

  it("replaces rights disclaimers with useful profile-aware publishing copy", () => {
    const disclaimer = {
      caption: "Suggestion only: I have not watched the original Instagram video. Source attribution must be retained.",
      hook: "Suggestion only",
      hashtags: ["#creator"],
      cta: "Follow for more",
    };
    const result = normalizeContentPackage(disclaimer, context);
    expect(hasDisclaimerContent(result)).toBe(false);
    expect(result.caption).toContain("Five productivity hacks");
    expect(result.cta).toBe("Save this for your next content session.");
  });

  it("creates a usable fallback when source metadata is sparse", () => {
    const result = createUsefulFallbackPackage({ ...context, title: null, userTopic: null });
    expect(result.caption).not.toMatch(/suggestion only|source attribution|watermark/i);
    expect(result.hashtags.length).toBeGreaterThan(0);
  });
});
