export type ProviderPublishingJobInput = {
  userId: number;
  mediaAssetId: number;
  socialAccountId: number;
  provider: string;
  providerRequestId: string | null;
  status: "scheduled" | "processing";
  caption: string;
  scheduledFor: Date | null;
  timezone: string;
  rightsConfirmed: true;
  publishUrl: string | null;
  providerResponse: Record<string, unknown>;
};

export async function recordProviderPublishingJob<T>(
  input: ProviderPublishingJobInput,
  repository: {
    createJob: (values: ProviderPublishingJobInput) => Promise<T>;
    markMediaQueued: (mediaAssetId: number, userId: number) => Promise<void>;
  },
) {
  const job = await repository.createJob(input);
  await repository.markMediaQueued(input.mediaAssetId, input.userId);
  return job;
}
