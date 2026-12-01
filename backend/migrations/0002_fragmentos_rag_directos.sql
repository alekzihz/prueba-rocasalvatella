-- Ejecutar después de 0001, en una transacción y tras revisar los datos existentes.
-- Si existen varias versiones para un documento, detenerse y decidir su reindexación.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM indices_rag GROUP BY documento_id HAVING count(*) > 1) THEN
        RAISE EXCEPTION 'Hay varias versiones de índice para un documento; revisar antes de migrar';
    END IF;
END $$;

ALTER TABLE fragmentos_rag ADD COLUMN documento_id BIGINT;
ALTER TABLE fragmentos_rag ADD COLUMN modelo_embedding VARCHAR(255);
ALTER TABLE fragmentos_rag ADD COLUMN version_pipeline VARCHAR(100);

UPDATE fragmentos_rag AS f
SET documento_id = i.documento_id,
    modelo_embedding = i.modelo,
    version_pipeline = i.version_pipeline
FROM indices_rag AS i WHERE i.id = f.indice_id;

ALTER TABLE fragmentos_rag ALTER COLUMN documento_id SET NOT NULL;
ALTER TABLE fragmentos_rag ALTER COLUMN modelo_embedding SET NOT NULL;
ALTER TABLE fragmentos_rag ALTER COLUMN version_pipeline SET NOT NULL;
ALTER TABLE fragmentos_rag DROP COLUMN indice_id;
ALTER TABLE fragmentos_rag ADD FOREIGN KEY (documento_id) REFERENCES documentos(id) ON DELETE CASCADE;
ALTER TABLE fragmentos_rag ADD UNIQUE (documento_id, posicion);
DROP TABLE indices_rag RESTRICT;
