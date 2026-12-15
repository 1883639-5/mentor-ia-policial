CREATE TABLE `arena_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`tipo` text NOT NULL,
	`discipline_id` text NOT NULL,
	`topic_id` text,
	`frente` text NOT NULL,
	`verso` text,
	`gabarito` text,
	`pegadinha` text,
	`fundamento` text,
	`fonte_chunk_id` text,
	`fonte_texto` text,
	`status` text NOT NULL,
	`criado_por` text NOT NULL,
	`origem` text,
	`chave` text NOT NULL,
	`fsrs_json` text NOT NULL,
	`due_at` text NOT NULL,
	`novo` integer DEFAULT true NOT NULL,
	`anki_note_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "tipo_campos" CHECK(("arena_cards"."tipo" = 'cebraspe' and "arena_cards"."gabarito" in ('C','E')) or ("arena_cards"."tipo" = 'pergunta_resposta' and "arena_cards"."verso" is not null)),
	CONSTRAINT "ia_tem_fonte" CHECK("arena_cards"."criado_por" <> 'ia' or "arena_cards"."fonte_chunk_id" is not null or "arena_cards"."fonte_texto" is not null)
);
--> statement-breakpoint
CREATE INDEX `arena_cards_due` ON `arena_cards` (`status`,`due_at`);--> statement-breakpoint
CREATE INDEX `arena_cards_chave` ON `arena_cards` (`discipline_id`,`chave`);--> statement-breakpoint
CREATE TABLE `arena_reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`reviewed_at` text NOT NULL,
	`dia_estudo` text NOT NULL,
	`resposta` text,
	`rating` integer NOT NULL,
	`elapsed_ms` integer NOT NULL,
	`foi_novo` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `arena_cards`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "rating_1_4" CHECK("arena_reviews"."rating" between 1 and 4),
	CONSTRAINT "elapsed_pos" CHECK("arena_reviews"."elapsed_ms" >= 0)
);
--> statement-breakpoint
CREATE INDEX `arena_reviews_dia` ON `arena_reviews` (`dia_estudo`);--> statement-breakpoint
CREATE TABLE `level_changes` (
	`id` text PRIMARY KEY NOT NULL,
	`discipline_id` text NOT NULL,
	`de` integer NOT NULL,
	`para` integer NOT NULL,
	`motivo` text NOT NULL,
	`sessions_json` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`discipline_id`) REFERENCES `disciplines`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "de_para_1_4" CHECK("level_changes"."de" between 1 and 4 and "level_changes"."para" between 1 and 4)
);
--> statement-breakpoint
CREATE INDEX `level_changes_disciplina` ON `level_changes` (`discipline_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `disciplines` ADD `pasta` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `bizu_md` text;