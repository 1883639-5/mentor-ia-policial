CREATE TABLE `bizu_paginas` (
	`id` text PRIMARY KEY NOT NULL,
	`topic_id` text NOT NULL,
	`ordem` integer NOT NULL,
	`titulo` text DEFAULT '' NOT NULL,
	`conteudo_json` text NOT NULL,
	`texto` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `bizus`(`topic_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `bizu_paginas_topico` ON `bizu_paginas` (`topic_id`,`ordem`);--> statement-breakpoint
CREATE TABLE `bizus` (
	`topic_id` text PRIMARY KEY NOT NULL,
	`editado_em` text NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action
);
