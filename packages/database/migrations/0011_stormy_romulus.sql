CREATE TABLE `desafios` (
	`id` text PRIMARY KEY NOT NULL,
	`semana` text NOT NULL,
	`dados_json` text NOT NULL,
	`status` text NOT NULL,
	`trocou` integer DEFAULT false NOT NULL,
	`criado_em` text NOT NULL,
	`aceito_em` text,
	`termina_em` text,
	`encerrado_em` text,
	`celebrado_em` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `desafios_semana_unique` ON `desafios` (`semana`);--> statement-breakpoint
ALTER TABLE `meta_items` ADD `extra` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `meta_items` ADD `desafio_id` text;