export function preparePublishingJob(input: {
  hasConnectedAccount: boolean;
  rightsConfirmed: boolean;
  scheduledFor?: Date | null;
}, now = new Date()) {
  if (!input.hasConnectedAccount) throw new Error("Connect an Upload-Post Instagram account before publishing.");
  if (!input.rightsConfirmed) throw new Error("Confirm that you have publishing rights before continuing.");
  if (input.scheduledFor && input.scheduledFor <= now) throw new Error("Choose a future time for a scheduled Reel.");
  return {
    status: input.scheduledFor ? "scheduled" as const : "processing" as const,
    scheduledFor: input.scheduledFor ?? null,
  };
}
