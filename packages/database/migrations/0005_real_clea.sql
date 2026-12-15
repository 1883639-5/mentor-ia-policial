CREATE TABLE `planejamentos` (
	`id` text PRIMARY KEY NOT NULL,
	`modo` text NOT NULL,
	`conteudo` text NOT NULL,
	`disciplinas_json` text NOT NULL,
	`volta_min_json` text,
	`volta_atual` integer DEFAULT 1 NOT NULL,
	`inicio` text NOT NULL,
	`ativo` integer DEFAULT true NOT NULL,
	`criado_em` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `meta_items` ADD `origem_item_id` text;--> statement-breakpoint
ALTER TABLE `meta_items` ADD `concluido_min` integer;--> statement-breakpoint
ALTER TABLE `meta_items` ADD `parcial` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `meta_items` ADD `volta` integer;--> statement-breakpoint
ALTER TABLE `topics` ADD `incidencia` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `incidencia_fonte` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `incidencia_usuario` text;