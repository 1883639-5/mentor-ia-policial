ALTER TABLE `study_sessions` ADD `tipo` text;--> statement-breakpoint
UPDATE study_sessions SET tipo = (SELECT CASE WHEN m.kind = 'reinforcement' THEN 'reforco' ELSE m.activity_type END FROM meta_items m WHERE m.id = study_sessions.meta_item_id) WHERE meta_item_id IS NOT NULL AND source NOT IN ('simulado', 'arena');
--> statement-breakpoint
UPDATE study_sessions SET tipo = 'questoes' WHERE tipo IS NULL AND correct IS NOT NULL AND source NOT IN ('simulado', 'arena');
