CREATE VIRTUAL TABLE `drive_chunks_fts` USING fts5(titulo, texto, content='drive_chunks', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
--> statement-breakpoint
CREATE TRIGGER `drive_chunks_ai` AFTER INSERT ON `drive_chunks` BEGIN
  INSERT INTO `drive_chunks_fts`(rowid, titulo, texto) VALUES (new.id, new.titulo, new.texto);
END;
--> statement-breakpoint
CREATE TRIGGER `drive_chunks_ad` AFTER DELETE ON `drive_chunks` BEGIN
  INSERT INTO `drive_chunks_fts`(`drive_chunks_fts`, rowid, titulo, texto) VALUES ('delete', old.id, old.titulo, old.texto);
END;
