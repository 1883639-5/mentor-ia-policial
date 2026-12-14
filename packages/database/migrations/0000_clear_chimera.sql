CREATE TABLE `availability` (
	`weekday` integer PRIMARY KEY NOT NULL,
	`minutos` integer NOT NULL,
	CONSTRAINT "weekday_0_6" CHECK("availability"."weekday" between 0 and 6),
	CONSTRAINT "minutos_pos" CHECK("availability"."minutos" >= 0)
);
--> statement-breakpoint
CREATE TABLE `blocks` (
	`id` text PRIMARY KEY NOT NULL,
	`itens` integer NOT NULL,
	`minimo_liquido` integer
);
--> statement-breakpoint
CREATE TABLE `disciplines` (
	`id` text PRIMARY KEY NOT NULL,
	`block_id` text NOT NULL,
	`nome` text NOT NULL,
	`ordem` integer NOT NULL,
	`itens_estimados` integer NOT NULL,
	`nivel_declarado` integer,
	`nivel_efetivo` integer,
	FOREIGN KEY (`block_id`) REFERENCES `blocks`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "nivel_declarado_1_4" CHECK("disciplines"."nivel_declarado" is null or "disciplines"."nivel_declarado" between 1 and 4),
	CONSTRAINT "nivel_efetivo_1_4" CHECK("disciplines"."nivel_efetivo" is null or "disciplines"."nivel_efetivo" between 1 and 4)
);
--> statement-breakpoint
CREATE TABLE `session_error_causes` (
	`session_id` text NOT NULL,
	`cause` text NOT NULL,
	`count` integer NOT NULL,
	PRIMARY KEY(`session_id`, `cause`),
	FOREIGN KEY (`session_id`) REFERENCES `study_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "count_pos" CHECK("session_error_causes"."count" > 0)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `simulados` (
	`id` text PRIMARY KEY NOT NULL,
	`titulo` text NOT NULL,
	`data` text NOT NULL,
	`duration_min` integer,
	`file_path` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`discipline_id` text NOT NULL,
	`topic_id` text,
	`meta_item_id` text,
	`simulado_id` text,
	`started_at` text NOT NULL,
	`dia_estudo` text NOT NULL,
	`duration_min` integer NOT NULL,
	`correct` integer,
	`wrong` integer,
	`blank` integer,
	`reviewed_before` integer,
	`gabarito_timing` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`simulado_id`) REFERENCES `simulados`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "duracao_pos" CHECK("study_sessions"."duration_min" >= 0),
	CONSTRAINT "placar_valido" CHECK(("study_sessions"."correct" is null and "study_sessions"."wrong" is null and "study_sessions"."blank" is null) or ("study_sessions"."correct" >= 0 and "study_sessions"."wrong" >= 0 and "study_sessions"."blank" >= 0 and "study_sessions"."correct" + "study_sessions"."wrong" + "study_sessions"."blank" > 0))
);
--> statement-breakpoint
CREATE INDEX `study_sessions_dia` ON `study_sessions` (`dia_estudo`);--> statement-breakpoint
CREATE INDEX `study_sessions_disciplina` ON `study_sessions` (`discipline_id`);--> statement-breakpoint
CREATE TABLE `topic_prereqs` (
	`topic_id` text NOT NULL,
	`prereq_id` text NOT NULL,
	PRIMARY KEY(`topic_id`, `prereq_id`),
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`prereq_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`discipline_id` text NOT NULL,
	`ordem` integer NOT NULL,
	`titulo` text NOT NULL,
	`lei_seca` integer DEFAULT false NOT NULL,
	`concl_pct` real DEFAULT 0 NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
