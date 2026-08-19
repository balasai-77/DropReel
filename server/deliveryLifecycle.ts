import {
  listActiveTemporaryDeliveryJobs,
  listDueTemporaryDeliveryCleanup,
  revokeTemporaryDelivery,
  updatePublishingJobStatus,
} from "./db";
import { mapProviderStatus, uploadPostService } from "./uploadPost";

export const TEMPORARY_DELIVERY_GRACE_MS = 5 * 60 * 1000;

export function cleanupAtForTerminalProviderStatus(status: "scheduled" | "processing" | "published" | "failed", now = new Date()) {
  return status === "published" || status === "failed" ? new Date(now.getTime() + TEMPORARY_DELIVERY_GRACE_MS) : undefined;
}

export async function reconcileTemporaryDeliveries(now = new Date()) {
  const activeJobs = await listActiveTemporaryDeliveryJobs();
  let checked = 0;
  let terminal = 0;

  for (const job of activeJobs) {
    if (!job.providerRequestId || (job.scheduledFor && job.scheduledFor > now)) continue;
    checked += 1;
    try {
      const providerResponse = await uploadPostService.getRequestStatus(job.providerRequestId);
      const status = mapProviderStatus(providerResponse.status);
      const deliveryCleanupAt = cleanupAtForTerminalProviderStatus(status, now);
      await updatePublishingJobStatus({
        id: job.id,
        userId: job.userId,
        status,
        publishUrl: providerResponse.post_url ?? job.publishUrl,
        providerResponse,
        deliveryCleanupAt,
      });
      if (deliveryCleanupAt) terminal += 1;
    } catch (error) {
      console.warn(`[TemporaryDelivery] Status reconciliation skipped for publishing job ${job.id}:`, error instanceof Error ? error.message : error);
    }
  }

  const due = await listDueTemporaryDeliveryCleanup(now);
  for (const job of due) await revokeTemporaryDelivery(job.id);

  return { checked, terminal, revoked: due.length };
}
