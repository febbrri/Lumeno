ALTER TABLE `plans` ADD `status` enum('active','inactive','archived') NOT NULL DEFAULT 'active';
