ALTER TABLE `weekly_metas` ADD `fim` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `weekly_metas` ADD `legado` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- As metas que já existem são semanas de segunda a domingo: continuam valendo até o domingo delas.
UPDATE `weekly_metas` SET `fim` = date(`week_start`, '+6 days'), `legado` = 1;
