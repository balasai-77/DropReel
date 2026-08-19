import { describe, expect, it } from "vitest";
import { preparePublishingJob } from "./publishingWorkflow";

describe("publishing job workflow", () => {
  it("creates an asynchronous processing job for an immediate, rights-confirmed delivery", () => {
    expect(preparePublishingJob({ hasConnectedAccount: true, rightsConfirmed: true })).toEqual({ status: "processing", scheduledFor: null });
  });

  it("creates a scheduled job only for a future time and rejects missing rights", () => {
    const future = new Date("2030-01-01T12:00:00.000Z");
    expect(preparePublishingJob({ hasConnectedAccount: true, rightsConfirmed: true, scheduledFor: future }, new Date("2029-01-01T00:00:00.000Z"))).toEqual({ status: "scheduled", scheduledFor: future });
    expect(() => preparePublishingJob({ hasConnectedAccount: true, rightsConfirmed: false })).toThrow("publishing rights");
  });
});
