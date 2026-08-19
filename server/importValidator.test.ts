import { afterEach, describe, expect, it, vi } from "vitest";
import { validatePublicMediaLink } from "./importValidator";

describe("public media link validation", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("rejects unsupported networks and private URL shapes before import", async () => {
    await expect(validatePublicMediaLink("https://example.com/video/1")).rejects.toThrow("Only public Instagram Reel URLs");
    await expect(validatePublicMediaLink("https://www.instagram.com/p/not-a-reel/")).rejects.toThrow("public Instagram Reel URL");
  });

  it("normalizes a valid public Instagram Reel source without claiming ownership", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, url: "https://www.instagram.com/reel/Example_123/", text: async () => "public reel" }));
    const result = await validatePublicMediaLink("https://instagram.com/reel/Example_123/?utm_source=copy");
    expect(result.platform).toBe("instagram");
    expect(result.sourceUrl).toBe("https://www.instagram.com/reel/Example_123/");
    expect(result.importStatus).toBe("needs_authorized_asset");
  });

  it("rejects a login-only Instagram response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, url: "https://www.instagram.com/accounts/login/", text: async () => "Log in to Instagram" }));
    await expect(validatePublicMediaLink("https://instagram.com/reel/Example_123/")).rejects.toThrow("isn't publicly accessible");
  });
});
