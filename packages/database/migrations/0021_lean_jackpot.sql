ALTER TABLE `meta_items` ADD `da_pessoa` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `meta_items` ADD `antes_da_baixa_json` text;--> statement-breakpoint
ALTER TABLE `planejamentos` ADD `volta_pessoa_json` text;