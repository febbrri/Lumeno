-- Curriculum, Teacher, dan Student (Execution Plan 1.0.1)
-- 1. Role baru "curriculum"
ALTER TABLE `users` MODIFY COLUMN `role` enum('super_admin','tenant_admin','curriculum','teacher','student') NOT NULL DEFAULT 'student';--> statement-breakpoint

-- 2. Course Builder: status publikasi, cache total lesson, cover, aturan penilaian
-- Course yang sudah ada tetap "published" supaya tidak tiba-tiba hilang dari murid.
ALTER TABLE `courses` ADD `status` enum('draft','published') NOT NULL DEFAULT 'published';--> statement-breakpoint
ALTER TABLE `courses` ADD `total_lessons` int;--> statement-breakpoint
ALTER TABLE `courses` ADD `thumbnail_url` varchar(500);--> statement-breakpoint
ALTER TABLE `courses` ADD `grading_rules` json;--> statement-breakpoint
ALTER TABLE `courses` ADD `updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP;--> statement-breakpoint

-- 3. Progres belajar: satu baris per (enrollment, lesson)
ALTER TABLE `student_progress` ADD `updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP;--> statement-breakpoint
ALTER TABLE `student_progress` ADD CONSTRAINT `student_progress_enrollment_id_strapi_lesson_id_unique` UNIQUE(`enrollment_id`,`strapi_lesson_id`);--> statement-breakpoint
CREATE INDEX `student_progress_enrollment_id_status_idx` ON `student_progress` (`enrollment_id`,`status`);--> statement-breakpoint

-- 4. Pengumpulan kuis / tugas
CREATE TABLE `submissions` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`enrollment_id` varchar(36) NOT NULL,
	`strapi_lesson_id` varchar(255) NOT NULL,
	`kind` enum('quiz','assignment') NOT NULL,
	`attempt` int NOT NULL DEFAULT 1,
	`status` enum('submitted','graded') NOT NULL DEFAULT 'submitted',
	`answers` json,
	`text_content` mediumtext,
	`url` varchar(1000),
	`file_key` varchar(255),
	`file_name` varchar(255),
	`file_size` int,
	`score` decimal(6,2),
	`max_score` decimal(6,2),
	`passed` boolean,
	`feedback` text,
	`graded_by` varchar(36),
	`submitted_at` timestamp NOT NULL DEFAULT (now()),
	`graded_at` timestamp,
	CONSTRAINT `submissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `submissions_enrollment_id_strapi_lesson_id_attempt_unique` UNIQUE(`enrollment_id`,`strapi_lesson_id`,`attempt`)
);--> statement-breakpoint
CREATE INDEX `submissions_tenant_id_status_submitted_at_idx` ON `submissions` (`tenant_id`,`status`,`submitted_at`);--> statement-breakpoint
CREATE INDEX `submissions_enrollment_id_idx` ON `submissions` (`enrollment_id`);--> statement-breakpoint
ALTER TABLE `submissions` ADD CONSTRAINT `submissions_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `submissions` ADD CONSTRAINT `submissions_enrollment_id_enrollments_id_fk` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `submissions` ADD CONSTRAINT `submissions_graded_by_users_id_fk` FOREIGN KEY (`graded_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint

-- 5. Rapor (report_metadata JSON dirender dinamis oleh client sesuai grading_style)
CREATE TABLE `report_cards` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`enrollment_id` varchar(36) NOT NULL,
	`grading_style` varchar(50) NOT NULL,
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`final_score` decimal(6,2),
	`mentor_notes` text,
	`report_metadata` json NOT NULL,
	`issued_by` varchar(36),
	`published_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	`updated_at` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `report_cards_id` PRIMARY KEY(`id`),
	CONSTRAINT `report_cards_enrollment_id_unique` UNIQUE(`enrollment_id`)
);--> statement-breakpoint
CREATE INDEX `report_cards_tenant_id_status_idx` ON `report_cards` (`tenant_id`,`status`);--> statement-breakpoint
ALTER TABLE `report_cards` ADD CONSTRAINT `report_cards_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `report_cards` ADD CONSTRAINT `report_cards_enrollment_id_enrollments_id_fk` FOREIGN KEY (`enrollment_id`) REFERENCES `enrollments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `report_cards` ADD CONSTRAINT `report_cards_issued_by_users_id_fk` FOREIGN KEY (`issued_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
