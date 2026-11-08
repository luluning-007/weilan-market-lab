CREATE TABLE `scan_locks` (
	`user_id` text PRIMARY KEY NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `scans` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`mode` text NOT NULL,
	`created_at` text NOT NULL,
	`as_of` text NOT NULL,
	`config` text NOT NULL,
	`results` text NOT NULL,
	`total` integer NOT NULL,
	`passed` integer NOT NULL,
	`pending` integer NOT NULL,
	`coverage` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `scan_user_time` ON `scans` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`user_id` text PRIMARY KEY NOT NULL,
	`config` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `watchlist` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`code` text NOT NULL,
	`mode` text NOT NULL,
	`name` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `watch_user` ON `watchlist` (`user_id`);