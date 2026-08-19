import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
  listActiveTemporaryDeliveryJobs: vi.fn(),
  listDueTemporaryDeliveryCleanup: vi.fn(),
  revokeTemporaryDelivery: vi.fn(),
  updatePublishingJobStatus: vi.fn(),
}));
const providerMocks = vi.hoisted(() => ({
  getRequestStatus: vi.fn(),
}));

vi.mock("./db", () => dbMocks);
vi.mock("./uploadPost", () => ({
  mapProviderStatus: (status: string) => status === "completed" ? "published" : "processing",
  uploadPostService: providerMocks,
}));

import { TEMPORARY_DELIVERY_GRACE_MS, cleanupAtForTerminalProviderStatus, reconcileTemporaryDeliveries } from "./deliveryLifecycle";

describe("temporary delivery lifecycle", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sets terminal delivery cleanup exactly five minutes after a successful provider result", async () => {
    const now = new Date("2026-08-19T12:00:00.000Z");
    dbMocks.listActiveTemporaryDeliveryJobs.mockResolvedValue([{ id: 7, userId: 4, providerRequestId: "request-7", scheduledFor: null, publishUrl: null }]);
    providerMocks.getRequestStatus.mockResolvedValue({ status: "completed", post_url: "https://instagram.example/reel/7" });
    dbMocks.listDueTemporaryDeliveryCleanup.mockResolvedValue([]);

    const result = await reconcileTemporaryDeliveries(now);

    expect(result).toEqual({ checked: 1, terminal: 1, revoked: 0 });
    expect(dbMocks.updatePublishingJobStatus).toHaveBeenCalledWith(expect.objectContaining({
      id: 7,
      status: "published",
      deliveryCleanupAt: new Date(now.getTime() + TEMPORARY_DELIVERY_GRACE_MS),
    }));
  });

  it("revokes due token access and clears the relay record", async () => {
    dbMocks.listActiveTemporaryDeliveryJobs.mockResolvedValue([]);
    dbMocks.listDueTemporaryDeliveryCleanup.mockResolvedValue([{ id: 11 }, { id: 12 }]);

    const result = await reconcileTemporaryDeliveries(new Date("2026-08-19T12:00:00.000Z"));

    expect(result).toEqual({ checked: 0, terminal: 0, revoked: 2 });
    expect(dbMocks.revokeTemporaryDelivery).toHaveBeenNthCalledWith(1, 11);
    expect(dbMocks.revokeTemporaryDelivery).toHaveBeenNthCalledWith(2, 12);
  });

  it("does not set a cleanup deadline for active provider work", () => {
    expect(cleanupAtForTerminalProviderStatus("processing")).toBeUndefined();
  });
});
