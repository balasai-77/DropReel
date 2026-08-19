CREATE TABLE `ai_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`tone` varchar(64) NOT NULL DEFAULT 'Casual',
	`captionLength` varchar(32) NOT NULL DEFAULT 'Medium',
	`language` varchar(64) NOT NULL DEFAULT 'English',
	`emojiUsage` varchar(32) NOT NULL DEFAULT 'Light',
	`hashtagStrategy` varchar(64) NOT NULL DEFAULT 'Balanced',
	`audience` text,
	`brandVoice` text,
	`ctaPreference` varchar(64) NOT NULL DEFAULT 'Follow',
	`customInstructions` text,
	`autoSuggest` boolean NOT NULL DEFAULT true,
	`isDefault` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `ai_profiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_suggestions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`mediaAssetId` int NOT NULL,
	`userId` int NOT NULL,
	`aiProfileId` int,
	`caption` text NOT NULL,
	`hook` text NOT NULL,
	`hashtags` json NOT NULL,
	`cta` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_suggestions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `connected_social_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`provider` varchar(64) NOT NULL DEFAULT 'upload-post',
	`providerUserId` varchar(255) NOT NULL,
	`instagramHandle` varchar(255),
	`displayName` varchar(255) NOT NULL,
	`connectionStatus` enum('pending','connected','disconnected','error') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `connected_social_accounts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `media_assets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`assetKey` varchar(32) NOT NULL,
	`userId` int NOT NULL,
	`sourcePlatform` enum('instagram','youtube') NOT NULL,
	`sourceUrl` text NOT NULL,
	`sourceTitle` text,
	`sourceAuthor` varchar(255),
	`sourceThumbnail` text,
	`previewUrl` text,
	`sourceDescription` text,
	`durationSeconds` int,
	`width` int,
	`height` int,
	`aspectRatio` varchar(32),
	`importStatus` enum('validated','ready','needs_authorized_asset','queued','published','failed') NOT NULL DEFAULT 'validated',
	`userTopic` text,
	`importedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `media_assets_id` PRIMARY KEY(`id`),
	CONSTRAINT `media_assets_assetKey_unique` UNIQUE(`assetKey`)
);
--> statement-breakpoint
CREATE TABLE `publishing_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`mediaAssetId` int NOT NULL,
	`socialAccountId` int,
	`provider` varchar(64) NOT NULL DEFAULT 'upload-post',
	`providerRequestId` varchar(255),
	`status` enum('draft','scheduled','processing','published','failed','blocked') NOT NULL DEFAULT 'draft',
	`caption` text NOT NULL,
	`scheduledFor` timestamp,
	`timezone` varchar(64) NOT NULL DEFAULT 'UTC',
	`rightsConfirmed` boolean NOT NULL DEFAULT false,
	`publishUrl` text,
	`providerResponse` json,
	`lastError` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `publishing_jobs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ai_profiles` ADD CONSTRAINT `ai_profiles_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_suggestions` ADD CONSTRAINT `ai_suggestions_mediaAssetId_media_assets_id_fk` FOREIGN KEY (`mediaAssetId`) REFERENCES `media_assets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_suggestions` ADD CONSTRAINT `ai_suggestions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_suggestions` ADD CONSTRAINT `ai_suggestions_aiProfileId_ai_profiles_id_fk` FOREIGN KEY (`aiProfileId`) REFERENCES `ai_profiles`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `connected_social_accounts` ADD CONSTRAINT `connected_social_accounts_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD CONSTRAINT `publishing_jobs_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD CONSTRAINT `publishing_jobs_mediaAssetId_media_assets_id_fk` FOREIGN KEY (`mediaAssetId`) REFERENCES `media_assets`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD CONSTRAINT `publishing_jobs_socialAccountId_connected_social_accounts_id_fk` FOREIGN KEY (`socialAccountId`) REFERENCES `connected_social_accounts`(`id`) ON DELETE set null ON UPDATE no action;