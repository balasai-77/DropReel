import { describe, expect, it } from "vitest";
import { groupPublishingJobsByAccount } from "./publishingStatus";

describe("groupPublishingJobsByAccount", () => {
  it("groups every account-bound job under its connected social profile and excludes unassigned jobs", () => {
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
});
