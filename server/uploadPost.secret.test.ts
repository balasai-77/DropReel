import { describe, expect, it } from "vitest";

const providerEndpoint = "https://api.upload-post.com/api/uploadposts/users";

describe("Upload-Post provider credential", () => {
  it("is present only at runtime and is not rejected by the provider health request", async () => {
    const apiKey = process.env.UPLOAD_POST_API_KEY;

    expect(apiKey).toBeTruthy();
    expect(apiKey).not.toContain("undefined");

    const response = await fetch(providerEndpoint, {
      headers: {
        Authorization: `Apikey ${apiKey}`,
      },
    });

    expect(response.status).not.toBe(401);
    expect(response.status).not.toBe(403);
  }, 20_000);
});
