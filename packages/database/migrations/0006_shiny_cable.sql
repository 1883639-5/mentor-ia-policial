CREATE TABLE `avaliacoes` (
	`id` text PRIMARY KEY NOT NULL,
	`inicio` text NOT NULL,
	`fim` text NOT NULL,
	`tom` text NOT NULL,
	`dados_json` text NOT NULL,
	`criada_em` text NOT NULL,
	`lida_em` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `avaliacoes_inicio_unique` ON `avaliacoes` (`inicio`);--> statement-breakpoint
CREATE TABLE `compromissos` (
	`id` text PRIMARY KEY NOT NULL,
	`avaliacao_id` text NOT NULL,
	`chave` text NOT NULL,
	`ordem` integer NOT NULL,
	`compromisso_json` text NOT NULL,
	`meta_item_id` text,
	FOREIGN KEY (`avaliacao_id`) REFERENCES `avaliacoes`(`id`) ON UPDATE no action ON DELETE cascade
);
