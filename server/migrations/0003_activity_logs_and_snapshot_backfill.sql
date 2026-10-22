CREATE TABLE `activity_logs` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36),
	`user_id` varchar(36),
	`actor_name` varchar(255),
	`actor_email` varchar(255),
	`role` enum('super_admin','tenant_admin','teacher','student'),
	`action` varchar(100) NOT NULL,
	`method` varchar(10) NOT NULL,
	`path` varchar(500) NOT NULL,
	`status_code` int NOT NULL,
	`status` enum('success','failed','error') NOT NULL,
	`message` varchar(500),
	`ip_address` varchar(45),
	`user_agent` varchar(500),
	`created_at` timestamp(3) NOT NULL DEFAULT (now()),
	CONSTRAINT `activity_logs_id` PRIMARY KEY(`id`)
);

CREATE INDEX `activity_logs_created_at_idx` ON `activity_logs` (`created_at`);
CREATE INDEX `activity_logs_tenant_id_created_at_idx` ON `activity_logs` (`tenant_id`,`created_at`);
CREATE INDEX `activity_logs_role_created_at_idx` ON `activity_logs` (`role`,`created_at`);
CREATE INDEX `activity_logs_status_created_at_idx` ON `activity_logs` (`status`,`created_at`);

UPDATE `subscriptions` AS s
INNER JOIN `plans` AS p ON p.`id` = s.`plan_id`
SET s.`price_snapshot` = p.`price`, s.`billing_cycle_snapshot` = p.`billing_cycle`
WHERE s.`price_snapshot` IS NULL AND s.`billing_cycle_snapshot` IS NULL;
