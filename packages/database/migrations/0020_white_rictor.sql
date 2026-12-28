CREATE TABLE `baralho_assunto_topicos` (
	`assunto_id` text NOT NULL,
	`topic_id` text NOT NULL,
	PRIMARY KEY(`assunto_id`, `topic_id`),
	FOREIGN KEY (`assunto_id`) REFERENCES `baralho_assuntos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `baralho_assuntos` (
	`id` text PRIMARY KEY NOT NULL,
	`baralho_id` text NOT NULL,
	`ordem` integer NOT NULL,
	`caminho` text NOT NULL,
	`nome` text NOT NULL,
	`discipline_id` text,
	`total` integer NOT NULL,
	`liberado_em` text,
	FOREIGN KEY (`baralho_id`) REFERENCES `baralhos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `baralho_assuntos_caminho` ON `baralho_assuntos` (`baralho_id`,`caminho`);--> statement-breakpoint
CREATE TABLE `baralho_cards` (
	`card_id` text PRIMARY KEY NOT NULL,
	`baralho_id` text NOT NULL,
	`assunto_id` text NOT NULL,
	`codigo` text NOT NULL,
	`tipo` text NOT NULL,
	`letra` text,
	`letras` text DEFAULT '' NOT NULL,
	`frente_json` text NOT NULL,
	`verso_json` text NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `arena_cards`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`baralho_id`) REFERENCES `baralhos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`assunto_id`) REFERENCES `baralho_assuntos`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `baralho_cards_assunto` ON `baralho_cards` (`assunto_id`);--> statement-breakpoint
CREATE INDEX `baralho_cards_baralho` ON `baralho_cards` (`baralho_id`);--> statement-breakpoint
CREATE TABLE `baralhos` (
	`id` text PRIMARY KEY NOT NULL,
	`nome` text NOT NULL,
	`importado_em` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `arena_cards` ADD `saida_motivo` text;--> statement-breakpoint
ALTER TABLE `arena_cards` ADD `saida_nota` text;--> statement-breakpoint
ALTER TABLE `arena_cards` ADD `saida_em` text;--> statement-breakpoint
ALTER TABLE `arena_cards` ADD `corrigido_em` text;--> statement-breakpoint
ALTER TABLE `arena_reviews` ADD `certa` integer;--> statement-breakpoint
ALTER TABLE `arena_reviews` ADD `fora_da_conta` integer DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE `arena_reviews` SET `certa` = `rating` > 1 WHERE `card_id` IN (SELECT `id` FROM `arena_cards` WHERE `tipo` = 'cebraspe');
