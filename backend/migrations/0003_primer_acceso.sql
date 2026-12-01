-- Aplicar mediante el proceso de migración, no durante el arranque.
ALTER TABLE usuarios ADD COLUMN primer_acceso BOOLEAN NOT NULL DEFAULT TRUE;
