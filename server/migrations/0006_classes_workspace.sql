ALTER TABLE `classes` ADD `status` enum('active','completed') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `classes` ADD `schedule_note` varchar(255);--> statement-breakpoint
CREATE TABLE `class_mentors` (
	`class_id` varchar(36) NOT NULL,
	`mentor_id` varchar(36) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `class_mentors_class_id_mentor_id_pk` PRIMARY KEY(`class_id`,`mentor_id`)
);
--> statement-breakpoint
CREATE TABLE `class_milestones` (
	`id` varchar(36) NOT NULL,
	`class_id` varchar(36) NOT NULL,
	`title` varchar(255) NOT NULL,
	`description` text,
	`due_date` timestamp,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `class_milestones_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `class_mentors` ADD CONSTRAINT `class_mentors_class_id_classes_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `class_mentors` ADD CONSTRAINT `class_mentors_mentor_id_users_id_fk` FOREIGN KEY (`mentor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `class_milestones` ADD CONSTRAINT `class_milestones_class_id_classes_id_fk` FOREIGN KEY (`class_id`) REFERENCES `classes`(`id`) ON DELETE no action ON UPDATE no action;
