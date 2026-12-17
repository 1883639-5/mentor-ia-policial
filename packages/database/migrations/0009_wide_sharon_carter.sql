CREATE TABLE `caderno_erros` (
	`id` text PRIMARY KEY NOT NULL,
	`discipline_id` text NOT NULL,
	`topic_id` text,
	`motivo` text NOT NULL,
	`enunciado` text NOT NULL,
	`resposta_certa` text,
	`anotacao` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "enunciado_nao_vazio" CHECK(length(trim("caderno_erros"."enunciado")) > 0)
);
--> statement-breakpoint
CREATE INDEX `caderno_erros_disciplina` ON `caderno_erros` (`discipline_id`);--> statement-breakpoint
CREATE INDEX `caderno_erros_topico` ON `caderno_erros` (`topic_id`);