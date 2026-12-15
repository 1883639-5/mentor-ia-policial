CREATE TABLE `cut_scores` (
	`id` text PRIMARY KEY NOT NULL,
	`ano` integer NOT NULL,
	`cargo` text NOT NULL,
	`nota_liquida` real NOT NULL,
	`obs` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `drive_chunks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`document_id` text NOT NULL,
	`pagina_ini` integer NOT NULL,
	`pagina_fim` integer NOT NULL,
	`titulo` text,
	`texto` text NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `drive_documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `drive_chunks_documento` ON `drive_chunks` (`document_id`);--> statement-breakpoint
CREATE TABLE `drive_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`path` text NOT NULL,
	`tipo` text NOT NULL,
	`sha256` text,
	`mtime_ms` integer NOT NULL,
	`tamanho` integer NOT NULL,
	`discipline_id` text,
	`status` text NOT NULL,
	`paginas` integer,
	`erro` text,
	`indexado_em` text NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `drive_documents_path_unique` ON `drive_documents` (`path`);--> statement-breakpoint
CREATE INDEX `drive_documents_disciplina` ON `drive_documents` (`discipline_id`);--> statement-breakpoint
CREATE TABLE `error_notebook_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`document_id` text NOT NULL,
	`numero` integer NOT NULL,
	`banca` text NOT NULL,
	`orgao` text NOT NULL,
	`cargo` text NOT NULL,
	`ano` integer NOT NULL,
	`enunciado` text NOT NULL,
	`discipline_id` text,
	`card_id` text,
	FOREIGN KEY (`document_id`) REFERENCES `drive_documents`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`card_id`) REFERENCES `arena_cards`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `error_notebook_documento` ON `error_notebook_entries` (`document_id`);