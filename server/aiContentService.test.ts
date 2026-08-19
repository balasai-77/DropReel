import { describe, expect, it } from "vitest";
import { contentPackageSchema } from "./aiContentService";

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
});
