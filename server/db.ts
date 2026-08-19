import { and, desc, eq, isNotNull, isNull, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  aiProfiles,
  aiSuggestions,
  connectedSocialAccounts,
  InsertAiProfile,
  InsertAiSuggestion,
  InsertConnectedSocialAccount,
  InsertMediaAsset,
  InsertPublishingJob,
  mediaAssets,
  maintenanceTasks,
  publishingJobs,
  InsertUser,
  users,
} from "../drizzle/schema";
import { DEFAULT_AI_PROFILE } from "./aiProfileDefaults";
import { ensureDefaultAiProfile } from "./aiProfilePersistence";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

function ensureDb<T>(db: T | null): T {
  if (!db) throw new Error("Database connection is unavailable.");
  return db;
}

export async function getOrCreateDefaultAiProfile(userId: number) {
  const db = ensureDb(await getDb());
  return ensureDefaultAiProfile(userId, {
    findDefault: async () => (await db.select().from(aiProfiles).where(and(eq(aiProfiles.userId, userId), eq(aiProfiles.isDefault, true))).limit(1))[0],
    createDefault: async (values) => {
      await db.insert(aiProfiles).values(values);
      return (await db.select().from(aiProfiles).where(and(eq(aiProfiles.userId, userId), eq(aiProfiles.isDefault, true))).limit(1))[0]!;
    },
  });
}

export async function listAiProfiles(userId: number) {
  const db = ensureDb(await getDb());
  return db.select().from(aiProfiles).where(eq(aiProfiles.userId, userId)).orderBy(desc(aiProfiles.isDefault), desc(aiProfiles.updatedAt));
}

export async function getAiProfileForUser(id: number, userId: number) {
  const db = ensureDb(await getDb());
  return (await db.select().from(aiProfiles).where(and(eq(aiProfiles.id, id), eq(aiProfiles.userId, userId))).limit(1))[0];
}

export async function saveAiProfile(userId: number, input: Omit<InsertAiProfile, "id" | "userId" | "createdAt" | "updatedAt">) {
  const db = ensureDb(await getDb());
  await db.insert(aiProfiles).values({ ...input, userId });
  return (await db.select().from(aiProfiles).where(eq(aiProfiles.userId, userId)).orderBy(desc(aiProfiles.id)).limit(1))[0]!;
}

export async function createMediaAsset(input: InsertMediaAsset) {
  const db = ensureDb(await getDb());
  await db.insert(mediaAssets).values(input);
  return (await db.select().from(mediaAssets).where(eq(mediaAssets.assetKey, input.assetKey)).limit(1))[0]!;
}

export async function getMediaAssetForUser(id: number, userId: number) {
  const db = ensureDb(await getDb());
  return (await db.select().from(mediaAssets).where(and(eq(mediaAssets.id, id), eq(mediaAssets.userId, userId))).limit(1))[0];
}

export async function listMediaAssets(userId: number) {
  const db = ensureDb(await getDb());
  return db.select().from(mediaAssets).where(eq(mediaAssets.userId, userId)).orderBy(desc(mediaAssets.importedAt));
}

export async function updateMediaAssetStatus(id: number, userId: number, status: "validated" | "ready" | "needs_authorized_asset" | "queued" | "published" | "failed") {
  const db = ensureDb(await getDb());
  await db.update(mediaAssets).set({ importStatus: status }).where(and(eq(mediaAssets.id, id), eq(mediaAssets.userId, userId)));
}

export async function createAiSuggestion(input: InsertAiSuggestion) {
  const db = ensureDb(await getDb());
  await db.insert(aiSuggestions).values(input);
  return (await db.select().from(aiSuggestions).where(eq(aiSuggestions.mediaAssetId, input.mediaAssetId)).orderBy(desc(aiSuggestions.id)).limit(1))[0]!;
}

export async function getLatestAiSuggestion(mediaAssetId: number, userId: number) {
  const db = ensureDb(await getDb());
  return (await db.select().from(aiSuggestions).where(and(eq(aiSuggestions.mediaAssetId, mediaAssetId), eq(aiSuggestions.userId, userId))).orderBy(desc(aiSuggestions.id)).limit(1))[0];
}

export async function listConnectedAccounts(userId: number) {
  const db = ensureDb(await getDb());
  return db.select().from(connectedSocialAccounts).where(eq(connectedSocialAccounts.userId, userId)).orderBy(desc(connectedSocialAccounts.updatedAt));
}

export async function addConnectedAccount(userId: number, input: Omit<InsertConnectedSocialAccount, "id" | "userId" | "createdAt" | "updatedAt">) {
  const db = ensureDb(await getDb());
  await db.insert(connectedSocialAccounts).values({ ...input, userId });
  return (await db.select().from(connectedSocialAccounts).where(and(eq(connectedSocialAccounts.userId, userId), eq(connectedSocialAccounts.providerUserId, input.providerUserId))).limit(1))[0]!;
}

export async function upsertConnectedAccount(userId: number, input: Omit<InsertConnectedSocialAccount, "id" | "userId" | "createdAt" | "updatedAt">) {
  const db = ensureDb(await getDb());
  const existing = (await db.select().from(connectedSocialAccounts).where(and(eq(connectedSocialAccounts.userId, userId), eq(connectedSocialAccounts.providerUserId, input.providerUserId))).limit(1))[0];
  if (existing) {
    await db.update(connectedSocialAccounts).set({
      provider: input.provider,
      instagramHandle: input.instagramHandle ?? null,
      displayName: input.displayName,
      connectionStatus: input.connectionStatus,
    }).where(eq(connectedSocialAccounts.id, existing.id));
    return (await db.select().from(connectedSocialAccounts).where(eq(connectedSocialAccounts.id, existing.id)).limit(1))[0]!;
  }
  return addConnectedAccount(userId, input);
}

export async function getConnectedAccountForUser(id: number, userId: number) {
  const db = ensureDb(await getDb());
  return (await db.select().from(connectedSocialAccounts).where(and(eq(connectedSocialAccounts.id, id), eq(connectedSocialAccounts.userId, userId))).limit(1))[0];
}

export async function createPublishingJob(input: InsertPublishingJob) {
  const db = ensureDb(await getDb());
  await db.insert(publishingJobs).values(input);
  return (await db.select().from(publishingJobs).where(and(eq(publishingJobs.userId, input.userId), eq(publishingJobs.providerRequestId, input.providerRequestId ?? ""))).orderBy(desc(publishingJobs.id)).limit(1))[0]!;
}

export async function listPublishingJobs(userId: number) {
  const db = ensureDb(await getDb());
  return db.select().from(publishingJobs).where(eq(publishingJobs.userId, userId)).orderBy(desc(publishingJobs.updatedAt));
}

export async function findPublishingJobByDeliveryToken(tokenHash: string) {
  const db = ensureDb(await getDb());
  return (await db.select().from(publishingJobs).where(and(
    eq(publishingJobs.deliveryTokenHash, tokenHash),
    isNull(publishingJobs.deliveryAccessRevokedAt),
  )).limit(1))[0];
}

export async function attachTemporaryDelivery(input: {
  jobId: number;
  userId: number;
  tokenHash: string;
  sourceUrl: string;
}) {
  const db = ensureDb(await getDb());
  await db.update(publishingJobs).set({
    deliveryTokenHash: input.tokenHash,
    deliverySourceUrl: input.sourceUrl,
    deliveryCleanupAt: null,
    deliveryAccessRevokedAt: null,
  }).where(and(eq(publishingJobs.id, input.jobId), eq(publishingJobs.userId, input.userId)));
  return (await db.select().from(publishingJobs).where(eq(publishingJobs.id, input.jobId)).limit(1))[0];
}

export async function listDueTemporaryDeliveryCleanup(now = new Date()) {
  const db = ensureDb(await getDb());
  return db.select().from(publishingJobs).where(and(
    lte(publishingJobs.deliveryCleanupAt, now),
    isNull(publishingJobs.deliveryAccessRevokedAt),
  ));
}

export async function listActiveTemporaryDeliveryJobs() {
  const db = ensureDb(await getDb());
  return db.select().from(publishingJobs).where(and(
    isNotNull(publishingJobs.deliveryTokenHash),
    isNotNull(publishingJobs.deliverySourceUrl),
    isNull(publishingJobs.deliveryAccessRevokedAt),
  ));
}

export async function revokeTemporaryDelivery(jobId: number) {
  const db = ensureDb(await getDb());
  await db.update(publishingJobs).set({
    deliveryTokenHash: null,
    deliverySourceUrl: null,
    deliveryAccessRevokedAt: new Date(),
  }).where(eq(publishingJobs.id, jobId));
}

export async function getMaintenanceTask(taskKey: string) {
  const db = ensureDb(await getDb());
  return (await db.select().from(maintenanceTasks).where(eq(maintenanceTasks.taskKey, taskKey)).limit(1))[0];
}

export async function saveMaintenanceTask(taskKey: string, taskUid: string) {
  const db = ensureDb(await getDb());
  await db.insert(maintenanceTasks).values({ taskKey, taskUid }).onDuplicateKeyUpdate({ set: { taskUid } });
  return (await db.select().from(maintenanceTasks).where(eq(maintenanceTasks.taskKey, taskKey)).limit(1))[0]!;
}

export async function updatePublishingJobStatus(input: {
  id: number;
  userId: number;
  status: "scheduled" | "processing" | "published" | "failed";
  publishUrl?: string | null;
  providerResponse: Record<string, unknown>;
  lastError?: string | null;
  providerRequestId?: string | null;
  deliveryCleanupAt?: Date | null;
}) {
  const db = ensureDb(await getDb());
  await db.update(publishingJobs).set({
    status: input.status,
    publishUrl: input.publishUrl ?? null,
    providerResponse: input.providerResponse,
    lastError: input.lastError ?? null,
    ...(input.providerRequestId !== undefined ? { providerRequestId: input.providerRequestId } : {}),
    ...(input.deliveryCleanupAt !== undefined ? { deliveryCleanupAt: input.deliveryCleanupAt } : {}),
  }).where(and(eq(publishingJobs.id, input.id), eq(publishingJobs.userId, input.userId)));
  return (await db.select().from(publishingJobs).where(and(eq(publishingJobs.id, input.id), eq(publishingJobs.userId, input.userId))).limit(1))[0];
}
