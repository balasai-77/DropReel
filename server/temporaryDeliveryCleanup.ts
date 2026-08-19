import type { Request, Response } from "express";
import { getMaintenanceTask } from "./db";
import { reconcileTemporaryDeliveries } from "./deliveryLifecycle";
import { sdk } from "./_core/sdk";

export const TEMPORARY_DELIVERY_CLEANUP_TASK_KEY = "temporary-delivery-cleanup";

export async function handleTemporaryDeliveryCleanup(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });

    const task = await getMaintenanceTask(TEMPORARY_DELIVERY_CLEANUP_TASK_KEY);
    if (!task || task.taskUid !== user.taskUid) return res.status(403).json({ error: "unrecognized-maintenance-task" });

    return res.json({ ok: true, ...(await reconcileTemporaryDeliveries()) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Temporary delivery cleanup failed.";
    console.error("[TemporaryDelivery] Cleanup failed:", error);
    return res.status(500).json({ error: message, timestamp: new Date().toISOString() });
  }
}
