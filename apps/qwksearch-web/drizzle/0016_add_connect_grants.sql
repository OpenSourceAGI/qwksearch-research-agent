-- Partner-scoped API keys for "Sign in with QwkSearch" (lib/auth/connect-grants.ts).
CREATE TABLE `connect_grant` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`client_origin` text NOT NULL,
	`scopes` text NOT NULL,
	`key_hash` text NOT NULL,
	`key_prefix` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_used_at` integer,
	`revoked_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`)
);
CREATE UNIQUE INDEX `connect_grant_key_hash_unique` ON `connect_grant` (`key_hash`);
CREATE INDEX `connect_grant_user_id_idx` ON `connect_grant` (`user_id`);
CREATE INDEX `connect_grant_key_hash_idx` ON `connect_grant` (`key_hash`);
