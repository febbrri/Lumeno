CREATE TABLE `invoices` (
	`id` varchar(36) NOT NULL,
	`tenant_id` varchar(36) NOT NULL,
	`subscription_id` varchar(36),
	`invoice_number` varchar(50) NOT NULL,
	`amount` decimal(12,2) NOT NULL,
	`status` enum('unpaid','paid','overdue','canceled') NOT NULL DEFAULT 'unpaid',
	`issued_at` timestamp DEFAULT (now()),
	`due_date` timestamp NOT NULL,
	`paid_at` timestamp,
	CONSTRAINT `invoices_id` PRIMARY KEY(`id`),
	CONSTRAINT `invoices_invoice_number_unique` UNIQUE(`invoice_number`)
);

CREATE TABLE `password_reset_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`otp_hash` varchar(255) NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `password_reset_tokens_id` PRIMARY KEY(`id`)
);

CREATE TABLE `subscription_overrides` (
	`id` varchar(36) NOT NULL,
	`subscription_id` varchar(36) NOT NULL,
	`feature_id` varchar(36) NOT NULL,
	`value` varchar(500) NOT NULL,
	`created_at` timestamp DEFAULT (now()),
	CONSTRAINT `subscription_overrides_id` PRIMARY KEY(`id`),
	CONSTRAINT `subscription_overrides_subscription_id_feature_id_unique` UNIQUE(`subscription_id`,`feature_id`)
);

ALTER TABLE `features` ADD `type` enum('boolean','quantity','custom') DEFAULT 'boolean' NOT NULL;
ALTER TABLE `plan_features` ADD `value` varchar(500) NOT NULL;
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_tenant_id_tenants_id_fk` FOREIGN KEY (`tenant_id`) REFERENCES `tenants`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_subscription_id_subscriptions_id_fk` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `password_reset_tokens` ADD CONSTRAINT `password_reset_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `subscription_overrides` ADD CONSTRAINT `subscription_overrides_subscription_id_subscriptions_id_fk` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `subscription_overrides` ADD CONSTRAINT `subscription_overrides_feature_id_features_id_fk` FOREIGN KEY (`feature_id`) REFERENCES `features`(`id`) ON DELETE no action ON UPDATE no action;
ALTER TABLE `plan_features` DROP COLUMN `limit_value`;