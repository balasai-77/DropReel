import { describe, expect, it } from "vitest";
import { createTemporaryDeliveryUrl, hashDeliveryToken } from "./mediaDeliveryRelay";

describe("temporary media relay", () => {
  it("creates an opaque, file-like URL and hashes the access token before database lookup", () => {
    const token = "c1d3f9ab4d6e7f8890aa11bb22cc33dd";
    expect(createTemporaryDeliveryUrl(token)).toBe(`https://reelflow-6reowvbq.manus.space/api/media-delivery/${token}.mp4`);
    expect(hashDeliveryToken(token)).toHaveLength(64);
    expect(hashDeliveryToken(token)).not.toContain(token);
  });
});
