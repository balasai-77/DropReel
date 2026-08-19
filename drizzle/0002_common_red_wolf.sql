CREATE TABLE `maintenance_tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskKey` varchar(96) NOT NULL,
	`taskUid` varchar(65) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `maintenance_tasks_id` PRIMARY KEY(`id`),
	CONSTRAINT `maintenance_tasks_taskKey_unique` UNIQUE(`taskKey`)
);
--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD `deliveryTokenHash` varchar(128);--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD `deliveryCleanupAt` timestamp;--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD `deliveryAccessRevokedAt` timestamp;--> statement-breakpoint
ALTER TABLE `publishing_jobs` ADD CONSTRAINT `publishing_jobs_deliveryTokenHash_unique` UNIQUE(`deliveryTokenHash`);--> statement-breakpoint
CREATE INDEX `publishing_delivery_cleanup_idx` ON `publishing_jobs` (`deliveryCleanupAt`);