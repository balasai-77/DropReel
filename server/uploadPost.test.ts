import { describe, expect, it } from "vitest";
import { mapProviderStatus } from "./uploadPost";

describe("Upload-Post status mapping", () => {
  it("maps provider delivery states into DropReel job states", () => {
    expect(mapProviderStatus("queued")).toBe("scheduled");
    expect(mapProviderStatus("completed")).toBe("published");
    expect(mapProviderStatus("error")).toBe("failed");
    expect(mapProviderStatus("transcoding")).toBe("processing");
  });
});

