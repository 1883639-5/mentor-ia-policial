DROP INDEX `desafios_semana_unique`;--> statement-breakpoint
ALTER TABLE `desafios` ADD `vaga` text DEFAULT 'semana' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `desafios_vaga_semana` ON `desafios` (`vaga`,`semana`);