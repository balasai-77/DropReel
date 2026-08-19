import { afterEach, describe, expect, it, vi } from "vitest";
import { DROPREEL_UPLOAD_POST_CALLBACK_URL, getUploadPostRedirectUrl, mapProviderStatus, providerProfileUsername, UploadPostError, UploadPostService } from "./uploadPost";

describe("Upload-Post status mapping", () => {
  it("maps provider delivery states into DropReel job states", () => {
    expect(mapProviderStatus("queued")).toBe("scheduled");
    expect(mapProviderStatus("completed")).toBe("published");
    expect(mapProviderStatus("error")).toBe("failed");
    expect(mapProviderStatus("transcoding")).toBe("processing");
  });
});

describe("Upload-Post secure connection and publishing preflight", () => {
  const originalKey = process.env.UPLOAD_POST_API_KEY;

  afterEach(() => {
    process.env.UPLOAD_POST_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("uses a configured production callback URL and falls back to DropReel’s stable domain", () => {
    const originalRedirectUrl = process.env.UPLOAD_POST_REDIRECT_URL;
    process.env.UPLOAD_POST_REDIRECT_URL = "https://approved.example.com/provider-return";
    expect(getUploadPostRedirectUrl()).toBe("https://approved.example.com/provider-return");
    process.env.UPLOAD_POST_REDIRECT_URL = "";
    expect(getUploadPostRedirectUrl()).toBe(DROPREEL_UPLOAD_POST_CALLBACK_URL);
    process.env.UPLOAD_POST_REDIRECT_URL = originalRedirectUrl;
  });

  it("creates a provider OAuth link with a server-only API key and no Instagram credentials", async () => {
    process.env.UPLOAD_POST_API_KEY = "test-provider-key";
    const fetchMock = vi.spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Profile not found" }), { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, profile: { username: "dropreel_7", social_accounts: {} } }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, access_url: "https://app.upload-post.com/connect?token=secure", duration: "48h" }), { status: 200 }));

    const service = new UploadPostService();
    const result = await service.createInstagramConnectUrl({ username: providerProfileUsername(7), redirectUrl: DROPREEL_UPLOAD_POST_CALLBACK_URL });

    expect(result.accessUrl).toContain("app.upload-post.com/connect");
    expect(fetchMock.mock.calls[1]?.[1]?.headers).toMatchObject({ Authorization: "Apikey test-provider-key" });
    const jwtPayload = JSON.parse(String(fetchMock.mock.calls[2]?.[1]?.body));
    expect(jwtPayload.platforms).toEqual(["instagram"]);
    expect(jwtPayload.redirect_url).toBe(DROPREEL_UPLOAD_POST_CALLBACK_URL);
    expect(Object.keys(jwtPayload)).not.toContain("password");
    expect(Object.keys(jwtPayload)).not.toContain("instagram_username");
  });

  it("blocks a social-post page URL before submitting a Reel to the provider", async () => {
    const service = new UploadPostService();
    vi.spyOn(service, "getConnectedInstagramAccount").mockResolvedValue({ username: "creator", displayName: "Creator" });

    await expect(service.preflightReel({ providerUserId: "dropreel_1", videoUrl: "https://www.instagram.com/reel/abc123/" }))
      .rejects.toMatchObject<Partial<UploadPostError>>({ message: expect.stringContaining("direct video URL") });
  });

  it("confirms that a direct public media URL is reachable and video-like before it can be published", async () => {
    const service = new UploadPostService();
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(new Response("", {
      status: 200,
      headers: { "content-type": "video/mp4", "content-length": "1024" },
    }));

    const media = await service.verifyPublicVideo("https://example.com/reel.mp4");

    expect(media.contentType).toBe("video/mp4");
    expect(fetchMock).toHaveBeenCalledWith("https://example.com/reel.mp4", expect.objectContaining({ method: "HEAD" }));
  });
});
