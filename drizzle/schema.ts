import {
  boolean,
  int,
  json,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const aiProfiles = mysqlTable("ai_profiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  tone: varchar("tone", { length: 64 }).notNull().default("Casual"),
  captionLength: varchar("captionLength", { length: 32 }).notNull().default("Medium"),
  language: varchar("language", { length: 64 }).notNull().default("English"),
  emojiUsage: varchar("emojiUsage", { length: 32 }).notNull().default("Light"),
  hashtagStrategy: varchar("hashtagStrategy", { length: 64 }).notNull().default("Balanced"),
  audience: text("audience"),
  brandVoice: text("brandVoice"),
  ctaPreference: varchar("ctaPreference", { length: 64 }).notNull().default("Follow"),
  customInstructions: text("customInstructions"),
  autoSuggest: boolean("autoSuggest").notNull().default(true),
  isDefault: boolean("isDefault").notNull().default(false),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const mediaAssets = mysqlTable("media_assets", {
  id: int("id").autoincrement().primaryKey(),
  assetKey: varchar("assetKey", { length: 32 }).notNull().unique(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  sourcePlatform: mysqlEnum("sourcePlatform", ["instagram", "youtube"]).notNull(),
  sourceUrl: text("sourceUrl").notNull(),
  sourceTitle: text("sourceTitle"),
  sourceAuthor: varchar("sourceAuthor", { length: 255 }),
  sourceThumbnail: text("sourceThumbnail"),
  previewUrl: text("previewUrl"),
  sourceDescription: text("sourceDescription"),
  durationSeconds: int("durationSeconds"),
  width: int("width"),
  height: int("height"),
  aspectRatio: varchar("aspectRatio", { length: 32 }),
  importStatus: mysqlEnum("importStatus", ["validated", "ready", "needs_authorized_asset", "queued", "published", "failed"])
    .notNull()
    .default("validated"),
  userTopic: text("userTopic"),
  importedAt: timestamp("importedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const aiSuggestions = mysqlTable("ai_suggestions", {
  id: int("id").autoincrement().primaryKey(),
  mediaAssetId: int("mediaAssetId").notNull().references(() => mediaAssets.id, { onDelete: "cascade" }),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  aiProfileId: int("aiProfileId").references(() => aiProfiles.id, { onDelete: "set null" }),
  caption: text("caption").notNull(),
  hook: text("hook").notNull(),
  hashtags: json("hashtags").$type<string[]>().notNull(),
  cta: text("cta").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const connectedSocialAccounts = mysqlTable("connected_social_accounts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 64 }).notNull().default("upload-post"),
  providerUserId: varchar("providerUserId", { length: 255 }).notNull(),
  instagramHandle: varchar("instagramHandle", { length: 255 }),
  displayName: varchar("displayName", { length: 255 }).notNull(),
  connectionStatus: mysqlEnum("connectionStatus", ["pending", "connected", "disconnected", "error"])
    .notNull()
    .default("pending"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const publishingJobs = mysqlTable("publishing_jobs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  mediaAssetId: int("mediaAssetId").notNull().references(() => mediaAssets.id, { onDelete: "cascade" }),
  socialAccountId: int("socialAccountId").references(() => connectedSocialAccounts.id, { onDelete: "set null" }),
  provider: varchar("provider", { length: 64 }).notNull().default("upload-post"),
  providerRequestId: varchar("providerRequestId", { length: 255 }),
  status: mysqlEnum("status", ["draft", "scheduled", "processing", "published", "failed", "blocked"])
    .notNull()
    .default("draft"),
  caption: text("caption").notNull(),
  scheduledFor: timestamp("scheduledFor"),
  timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
  rightsConfirmed: boolean("rightsConfirmed").notNull().default(false),
  publishUrl: text("publishUrl"),
  providerResponse: json("providerResponse").$type<Record<string, unknown>>(),
  lastError: text("lastError"),
  deliveryTokenHash: varchar("deliveryTokenHash", { length: 128 }).unique(),
  deliverySourceUrl: text("deliverySourceUrl"),
  deliveryCleanupAt: timestamp("deliveryCleanupAt"),
  deliveryAccessRevokedAt: timestamp("deliveryAccessRevokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [index("publishing_delivery_cleanup_idx").on(table.deliveryCleanupAt)]);

export const maintenanceTasks = mysqlTable("maintenance_tasks", {
  id: int("id").autoincrement().primaryKey(),
  taskKey: varchar("taskKey", { length: 96 }).notNull().unique(),
  taskUid: varchar("taskUid", { length: 65 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AiProfile = typeof aiProfiles.$inferSelect;
export type InsertAiProfile = typeof aiProfiles.$inferInsert;
export type MediaAsset = typeof mediaAssets.$inferSelect;
export type InsertMediaAsset = typeof mediaAssets.$inferInsert;
export type AiSuggestion = typeof aiSuggestions.$inferSelect;
export type InsertAiSuggestion = typeof aiSuggestions.$inferInsert;
export type ConnectedSocialAccount = typeof connectedSocialAccounts.$inferSelect;
export type InsertConnectedSocialAccount = typeof connectedSocialAccounts.$inferInsert;
export type PublishingJob = typeof publishingJobs.$inferSelect;
export type InsertPublishingJob = typeof publishingJobs.$inferInsert;
export type MaintenanceTask = typeof maintenanceTasks.$inferSelect;
