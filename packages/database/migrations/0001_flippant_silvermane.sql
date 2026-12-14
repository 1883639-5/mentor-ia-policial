CREATE TABLE `alerts` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`ref_id` text,
	`texto` text NOT NULL,
	`created_at` text NOT NULL,
	`ack_at` text
);
--> statement-breakpoint
CREATE INDEX `alerts_ref` ON `alerts` (`tipo`,`ref_id`);--> statement-breakpoint
CREATE TABLE `meta_items` (
	`id` text PRIMARY KEY NOT NULL,
	`meta_id` text,
	`kind` text NOT NULL,
	`activity_type` text,
	`reinforcement_level` text,
	`discipline_id` text,
	`topic_id` text,
	`duration_min` integer NOT NULL,
	`scheduled_date` text,
	`day_order` integer DEFAULT 0 NOT NULL,
	`priority_delay` text,
	`status` text DEFAULT 'pendente' NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text,
	`completed_at` text,
	`material_path` text,
	`bizu_md` text,
	`is_favorite` integer DEFAULT false NOT NULL,
	`tags_json` text,
	`origem_session_id` text,
	`infracao` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`meta_id`) REFERENCES `weekly_metas`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`origem_session_id`) REFERENCES `study_sessions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "reforco_tem_nivel" CHECK(("meta_items"."kind" = 'reinforcement') = ("meta_items"."reinforcement_level" is not null)),
	CONSTRAINT "atividade_tem_tipo" CHECK(("meta_items"."kind" = 'activity') = ("meta_items"."activity_type" is not null)),
	CONSTRAINT "duracao_item_pos" CHECK("meta_items"."duration_min" > 0)
);
--> statement-breakpoint
CREATE INDEX `meta_items_meta` ON `meta_items` (`meta_id`);--> statement-breakpoint
CREATE INDEX `meta_items_data` ON `meta_items` (`scheduled_date`);--> statement-breakpoint
CREATE TABLE `weekly_metas` (
	`id` text PRIMARY KEY NOT NULL,
	`week_start` text NOT NULL,
	`gerada_em` text NOT NULL,
	`modo_atraso` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_metas_week_start_unique` ON `weekly_metas` (`week_start`);