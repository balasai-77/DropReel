export type AccountBoundJob = {
  socialAccountId: number | null;
};

export function groupPublishingJobsByAccount<T extends AccountBoundJob>(jobs: readonly T[]) {
  return jobs.reduce<Record<number, T[]>>((groups, job) => {
    if (job.socialAccountId === null) return groups;
    (groups[job.socialAccountId] ??= []).push(job);
    return groups;
  }, {});
}

export type ProfileDeliveryAccount = {
  id: number;
  displayName: string;
  instagramHandle: string | null;
  connectionStatus: string;
};

export type ProfileReadiness = {
  accountId: number;
  ready: boolean;
  reason: string | null;
};

export type DeliveryJob = AccountBoundJob & {
  id: number;
  providerRequestId: string | null;
};

export function buildProfileDeliveryView<T extends DeliveryJob>(input: {
  accounts: readonly ProfileDeliveryAccount[];
  jobs: readonly T[];
  readiness: readonly ProfileReadiness[];
}) {
  const groupedJobs = groupPublishingJobsByAccount(input.jobs);
  return input.accounts.map((account) => {
    const readiness = input.readiness.find((item) => item.accountId === account.id) ?? null;
    const jobs = groupedJobs[account.id] ?? [];
    return {
      account,
      readiness: readiness ?? { accountId: account.id, ready: false, reason: "Checking secure provider connection status." },
      jobs: jobs.map((job) => ({ ...job, canRefresh: Boolean(job.providerRequestId) })),
    };
  });
}
