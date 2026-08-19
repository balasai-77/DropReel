import { describe, expect, it } from "vitest";
import { DEFAULT_AI_PROFILE } from "./aiProfileDefaults";

describe("default AI profile", () => {
  it("enables automatic suggestions for newly created creator profiles", () => {
    expect(DEFAULT_AI_PROFILE.autoSuggest).toBe(true);
    expect(DEFAULT_AI_PROFILE.isDefault).toBe(true);
    expect(DEFAULT_AI_PROFILE.language).toBe("English");
  });
});
