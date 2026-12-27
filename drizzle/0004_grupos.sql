CREATE TABLE `habit_group` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `habit` ADD `group_id` integer REFERENCES habit_group(id) ON DELETE set null;