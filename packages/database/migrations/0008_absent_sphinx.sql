ALTER TABLE `simulados` ADD `formato` text DEFAULT 'ce' NOT NULL CHECK (`formato` in ('ce', 'me'));--> statement-breakpoint
ALTER TABLE `study_sessions` ADD `formato` text DEFAULT 'ce' NOT NULL CHECK (`formato` in ('ce', 'me'));
