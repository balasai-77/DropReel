import { describe, expect, it } from "vitest";
import { buildProfileDeliveryView, groupPublishingJobsByAccount } from "../shared/publishingStatus";

describe("account-grouped publishing status", () => {
  it("keeps every job under its selected social account and omits unassigned jobs", () => {
    const grouped = groupPublishingJobsByAccount([
      { id: 1, socialAccountId: 10, status: "processing" },
      { id: 2, socialAccountId: 11, status: "published" },
      { id: 3, socialAccountId: 10, status: "failed" },
      { id: 4, socialAccountId: null, status: "draft" },
    ]);

    expect(grouped[10]?.map((job) => job.id)).toEqual([1, 3]);
    expect(grouped[11]?.map((job) => job.id)).toEqual([2]);
    expect(grouped).not.toHaveProperty("null");
  });

  it("builds a complete profile delivery view with readiness and refresh eligibility for every job", () => {
    const view = buildProfileDeliveryView({
      accounts: [
        { id: 10, displayName: "Alpha", instagramHandle: "@alpha", connectionStatus: "connected" },
        { id: 11, displayName: "Beta", instagramHandle: "@beta", connectionStatus: "connected" },
      ],
      readiness: [
        { accountId: 10, ready: true, reason: null },
        { accountId: 11, ready: false, reason: "Authorization expired." },
      ],
      jobs: [
        { id: 1, socialAccountId: 10, providerRequestId: "request-1", status: "processing" },
        { id: 2, socialAccountId: 10, providerRequestId: null, status: "draft" },
        { id: 3, socialAccountId: 11, providerRequestId: "request-3", status: "failed" },
      ],
    });

    expect(view[0]).toMatchObject({ readiness: { ready: true }, jobs: [{ id: 1, canRefresh: true }, { id: 2, canRefresh: false }] });
    expect(view[1]).toMatchObject({ readiness: { ready: false, reason: "Authorization expired." }, jobs: [{ id: 3, canRefresh: true }] });
  });
});
