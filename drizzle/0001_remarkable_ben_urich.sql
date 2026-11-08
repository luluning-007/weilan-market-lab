CREATE TABLE `scan_items` (
	`id` text PRIMARY KEY NOT NULL,
	`scan_id` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `items_scan` ON `scan_items` (`scan_id`);