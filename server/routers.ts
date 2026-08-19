import { COOKIE_NAME } from "@shared/const";
import { randomUUID } from "crypto";
import { z } from "zod";
import { createUsefulFallbackPackage, hasDisclaimerContent, openAIService } from "./aiContentService";
import { buildDeepAccountAnalytics } from "./analyticsEngine";
import { analyticsAiService } from "./analyticsAiService";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import {
  addConnectedAccount,
  attachTemporaryDelivery,
  createAiSuggestion,
  createMediaAsset,
  createPublishingJob,
  getAiProfileForUser,
  getConnectedAccountForUser,
  getLatestAiSuggestion,
  getMediaAssetForUser,
  getOrCreateDefaultAiProfile,
  listAiProfiles,
  listConnectedAccounts,
  listMediaAssets,
  listPublishingJobs,
  revokeTemporaryDelivery,
  saveAiProfile,
  updateMediaAssetStatus,
  updatePublishingJobStatus,
  upsertConnectedAccount,
} from "./db";
import { importLinkSchema, validatePublicMediaLink } from "./importValidator";
import { preparePublishingJob } from "./publishingWorkflow";
import { getUploadPostRedirectUrl, mapProviderStatus, providerProfileUsername, uploadPostService } from "./uploadPost";
import { cleanupAtForTerminalProviderStatus } from "./deliveryLifecycle";
import { createTemporaryDeliveryUrl, hashDeliveryToken } from "./mediaDeliveryRelay";

const profileInput = z.object({
  name: z.string().trim().min(2).max(120),
  tone: z.string().trim().min(2).max(64),
  captionLength: z.string().trim().min(2).max(32),
  language: z.string().trim().min(2).max(64),
  emojiUsage: z.string().trim().min(2).max(32),
  hashtagStrategy: z.string().trim().min(2).max(64),
  audience: z.string().trim().max(500).optional(),
  brandVoice: z.string().trim().max(500).optional(),
  ctaPreference: z.string().trim().min(2).max(64),
  customInstructions: z.string().trim().max(800).optional(),
  autoSuggest: z.boolean().default(true),
});

async function loadAccountAnalytics(userId: number, socialAccountId: number) {
  const account = await getConnectedAccountForUser(socialAccountId, userId);
  if (!account) throw new Error("The selected Instagram profile was not found.");
  const jobs = (await listPublishingJobs(userId)).filter((job) => job.socialAccountId === account.id);
  try {
    const providerMetrics = await uploadPostService.getProfileAnalytics(account.providerUserId);
    const recentPublished = jobs.filter((job) => job.providerRequestId && job.status === "published").slice(0, 12);
    const postResults = await Promise.allSettled(recentPublished.map((job) => uploadPostService.getPostAnalytics(job.providerRequestId!)));
    const postAnalytics = postResults.flatMap((result, index) => result.status === "fulfilled" ? [{ caption: recentPublished[index]?.caption ?? "Published Reel", data: result.value }] : []);
    return { account, analytics: buildDeepAccountAnalytics({ jobs, providerMetrics, postAnalytics }) };
  } catch (error) {
    const providerError = error instanceof Error ? error.message : "Provider metrics are temporarily unavailable.";
    return { account, analytics: buildDeepAccountAnalytics({ jobs, providerMetrics: null, providerError, postAnalytics: [] }) };
  }
}

function preferencesFromProfile(profile: Awaited<ReturnType<typeof getOrCreateDefaultAiProfile>>) {
  return {
    tone: profile.tone,
    captionLength: profile.captionLength,
    language: profile.language,
    emojiUsage: profile.emojiUsage,
    hashtagStrategy: profile.hashtagStrategy,
    audience: profile.audience,
    brandVoice: profile.brandVoice,
    ctaPreference: profile.ctaPreference,
    customInstructions: profile.customInstructions,
  };
}

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),
  workspace: router({
    overview: protectedProcedure.query(async ({ ctx }) => {
      const profile = await getOrCreateDefaultAiProfile(ctx.user.id);
      const [mediaAssets, aiProfiles, accounts, jobs] = await Promise.all([
        listMediaAssets(ctx.user.id),
        listAiProfiles(ctx.user.id),
        listConnectedAccounts(ctx.user.id),
        listPublishingJobs(ctx.user.id),
      ]);
      const privateAccounts = accounts.map((account, index) => ({
        id: account.id,
        displayName: `Connected Instagram account ${index + 1}`,
        instagramHandle: null,
        connectionStatus: account.connectionStatus,
      }));
      return { profile, mediaAssets, aiProfiles, accounts: privateAccounts, jobs, providerConfigured: uploadPostService.isConfigured() };
    }),
    accountAnalytics: protectedProcedure.input(z.object({ socialAccountId: z.number().int().positive() })).query(async ({ ctx, input }) => {
      const { account, analytics } = await loadAccountAnalytics(ctx.user.id, input.socialAccountId);
      return analytics;
    }),
    generateAnalyticsGrowthPlan: protectedProcedure.input(z.object({ socialAccountId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const { account, analytics } = await loadAccountAnalytics(ctx.user.id, input.socialAccountId);
      return { analytics, plan: await analyticsAiService.generateGrowthPlan(analytics) };
    }),
    importFromLink: protectedProcedure.input(importLinkSchema).mutation(async ({ ctx, input }) => {
      const validated = await validatePublicMediaLink(input.sourceUrl);
      const fallbackProfile = await getOrCreateDefaultAiProfile(ctx.user.id);
      const profile = input.aiProfileId ? await getAiProfileForUser(input.aiProfileId, ctx.user.id) : fallbackProfile;
      if (!profile) throw new Error("The selected AI profile was not found.");
      const asset = await createMediaAsset({
        assetKey: randomUUID().replace(/-/g, "").slice(0, 24),
        userId: ctx.user.id,
        sourcePlatform: validated.platform,
        sourceUrl: validated.sourceUrl,
        sourceTitle: validated.sourceTitle,
        sourceAuthor: validated.sourceAuthor,
        sourceThumbnail: validated.sourceThumbnail,
        previewUrl: validated.previewUrl,
        sourceDescription: validated.sourceDescription,
        durationSeconds: validated.durationSeconds,
        width: validated.width,
        height: validated.height,
        aspectRatio: validated.aspectRatio,
        importStatus: validated.importStatus,
        userTopic: input.topic ?? null,
      });

      if (!profile.autoSuggest) return { asset, suggestion: null, autoSuggested: false, notice: validated.publicAccessNotice };
      const suggestion = await openAIService.generateContentPackage({
        title: asset.sourceTitle,
        sourceDescription: asset.sourceDescription,
        sourcePlatform: asset.sourcePlatform,
        userTopic: asset.userTopic,
        preferences: preferencesFromProfile(profile),
      });
      const savedSuggestion = await createAiSuggestion({ mediaAssetId: asset.id, userId: ctx.user.id, aiProfileId: profile.id, ...suggestion });
      return { asset, suggestion: savedSuggestion, autoSuggested: true, notice: validated.publicAccessNotice };
    }),
    generateContent: protectedProcedure.input(z.object({ mediaAssetId: z.number().int().positive(), aiProfileId: z.number().int().positive().optional() })).mutation(async ({ ctx, input }) => {
      const [asset, fallbackProfile] = await Promise.all([getMediaAssetForUser(input.mediaAssetId, ctx.user.id), getOrCreateDefaultAiProfile(ctx.user.id)]);
      if (!asset) throw new Error("This imported media item was not found.");
      const profile = input.aiProfileId ? await getAiProfileForUser(input.aiProfileId, ctx.user.id) : fallbackProfile;
      if (!profile) throw new Error("The selected AI profile was not found.");
      const suggestion = await openAIService.generateContentPackage({
        title: asset.sourceTitle,
        sourceDescription: asset.sourceDescription,
        sourcePlatform: asset.sourcePlatform,
        userTopic: asset.userTopic,
        preferences: preferencesFromProfile(profile),
      });
      return createAiSuggestion({ mediaAssetId: asset.id, userId: ctx.user.id, aiProfileId: profile.id, ...suggestion });
    }),
    latestSuggestion: protectedProcedure.input(z.object({ mediaAssetId: z.number().int().positive() })).query(async ({ ctx, input }) => {
      const [suggestion, asset, profile] = await Promise.all([
        getLatestAiSuggestion(input.mediaAssetId, ctx.user.id),
        getMediaAssetForUser(input.mediaAssetId, ctx.user.id),
        getOrCreateDefaultAiProfile(ctx.user.id),
      ]);
      if (!suggestion || !asset || !hasDisclaimerContent(suggestion)) return suggestion;
      return {
        ...suggestion,
        ...createUsefulFallbackPackage({
          title: asset.sourceTitle,
          sourceDescription: asset.sourceDescription,
          sourcePlatform: asset.sourcePlatform,
          userTopic: asset.userTopic,
          preferences: preferencesFromProfile(profile),
        }),
      };
    }),
    createProfile: protectedProcedure.input(profileInput).mutation(({ ctx, input }) => saveAiProfile(ctx.user.id, { ...input, isDefault: false })),
    startInstagramConnection: protectedProcedure.mutation(async ({ ctx }) => {
      const callbackUrl = getUploadPostRedirectUrl();
      const connection = await uploadPostService.createInstagramConnectUrl({ username: providerProfileUsername(ctx.user.id), redirectUrl: callbackUrl });
      return { ...connection, callbackUrl };
    }),
    providerReadiness: protectedProcedure.query(({ ctx }) => uploadPostService.getInstagramReadiness(providerProfileUsername(ctx.user.id))),
    connectedProfileReadiness: protectedProcedure.query(async ({ ctx }) => {
      const accounts = await listConnectedAccounts(ctx.user.id);
      return Promise.all(accounts.map(async (account) => {
        const readiness = await uploadPostService.getInstagramReadiness(account.providerUserId);
        return {
          accountId: account.id,
          ready: readiness.ready && account.connectionStatus === "connected",
          reason: readiness.ready ? null : readiness.reason,
        };
      }));
    }),
    syncInstagramConnection: protectedProcedure.mutation(async ({ ctx }) => {
      const providerUserId = providerProfileUsername(ctx.user.id);
      const readiness = await uploadPostService.getInstagramReadiness(providerUserId);
      if (!readiness.ready || !readiness.account) return { connected: false as const, account: null, reason: readiness.reason };
      const account = readiness.account;
      const saved = await upsertConnectedAccount(ctx.user.id, {
        provider: "upload-post",
        providerUserId,
        displayName: account.displayName,
        instagramHandle: account.username,
        connectionStatus: "connected",
      });
      return { connected: true as const, account: { id: saved.id, connectionStatus: saved.connectionStatus }, reason: null };
    }),
    publish: protectedProcedure.input(z.object({
      mediaAssetId: z.number().int().positive(),
      socialAccountId: z.number().int().positive(),
      videoUrl: z.string().url(),
      caption: z.string().trim().min(1).max(2200),
      rightsConfirmed: z.literal(true),
      scheduledFor: z.coerce.date().optional(),
      timezone: z.string().trim().min(2).max(64).default("UTC"),
    })).mutation(async ({ ctx, input }) => {
      const [asset, account] = await Promise.all([
        getMediaAssetForUser(input.mediaAssetId, ctx.user.id),
        getConnectedAccountForUser(input.socialAccountId, ctx.user.id),
      ]);
      if (!asset) throw new Error("This imported media item was not found.");
      if (!account || account.connectionStatus !== "connected") throw new Error("Connect an Upload-Post Instagram account before publishing.");
      if (!uploadPostService.isConfigured()) throw new Error("The Upload-Post provider key is not configured.");
      const preparation = preparePublishingJob({ hasConnectedAccount: true, rightsConfirmed: input.rightsConfirmed, scheduledFor: input.scheduledFor });

      await uploadPostService.verifyPublicVideo(input.videoUrl);
      const deliveryToken = randomUUID().replace(/-/g, "");
      const draft = await createPublishingJob({
        userId: ctx.user.id,
        mediaAssetId: asset.id,
        socialAccountId: account.id,
        provider: "upload-post",
        providerRequestId: `handoff-${deliveryToken.slice(0, 16)}`,
        status: preparation.status,
        caption: input.caption,
        scheduledFor: preparation.scheduledFor,
        timezone: input.timezone,
        rightsConfirmed: true,
      });
      await attachTemporaryDelivery({ jobId: draft.id, userId: ctx.user.id, tokenHash: hashDeliveryToken(deliveryToken), sourceUrl: input.videoUrl });

      try {
        const providerResult = await uploadPostService.submitReel({
          providerUserId: account.providerUserId,
          videoUrl: createTemporaryDeliveryUrl(deliveryToken),
          caption: input.caption,
          scheduledFor: input.scheduledFor,
          timezone: input.timezone,
        });
        const status = mapProviderStatus(providerResult.status) === "published" ? "published" : preparation.status;
        const job = await updatePublishingJobStatus({
          id: draft.id,
          userId: ctx.user.id,
          status,
          publishUrl: providerResult.post_url ?? null,
          providerResponse: providerResult,
          providerRequestId: providerResult.job_id ?? providerResult.request_id ?? draft.providerRequestId,
          deliveryCleanupAt: cleanupAtForTerminalProviderStatus(status),
        });
        await updateMediaAssetStatus(asset.id, ctx.user.id, "queued");
        return job;
      } catch (error) {
        await revokeTemporaryDelivery(draft.id);
        await updatePublishingJobStatus({
          id: draft.id,
          userId: ctx.user.id,
          status: "failed",
          providerResponse: {},
          lastError: error instanceof Error ? error.message : "The provider rejected the temporary delivery handoff.",
        });
        throw error;
      }
    }),
    refreshPublishingStatus: protectedProcedure.input(z.object({ jobId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const job = (await listPublishingJobs(ctx.user.id)).find((item) => item.id === input.jobId);
      if (!job) throw new Error("This publishing job was not found.");
      if (!job.providerRequestId) return job;
      try {
        const providerResult = await uploadPostService.getRequestStatus(job.providerRequestId);
        const status = mapProviderStatus(providerResult.status);
        const updated = await updatePublishingJobStatus({
          id: job.id,
          userId: ctx.user.id,
          status,
          publishUrl: providerResult.post_url ?? job.publishUrl,
          providerResponse: providerResult,
          deliveryCleanupAt: cleanupAtForTerminalProviderStatus(status),
        });
        return updated;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to refresh the provider status.";
        await updatePublishingJobStatus({
          id: job.id,
          userId: ctx.user.id,
          status: job.status === "scheduled" ? "scheduled" : "processing",
          publishUrl: job.publishUrl,
          providerResponse: job.providerResponse ?? {},
          lastError: message,
        });
        throw new Error(message);
      }
    }),
  }),
});

export type AppRouter = typeof appRouter;
