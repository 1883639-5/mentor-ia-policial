ALTER TABLE `topics` ADD `situacao_usuario` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `situacao_em` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `da_pessoa` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `topics` ADD `excluido_em` text;