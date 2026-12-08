ALTER TABLE ais.ais_dataset
    ADD COLUMN is_default boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT ais_dataset_default_must_be_active
        CHECK (NOT is_default OR is_active);

WITH preferred AS (
    SELECT id
    FROM ais.ais_dataset
    WHERE is_active
      AND location_name = 'Singapore'
    ORDER BY voyage_date DESC, id DESC
    LIMIT 1
)
UPDATE ais.ais_dataset AS dataset
SET is_default = true,
    updated_at = now()
FROM preferred
WHERE dataset.id = preferred.id;

CREATE UNIQUE INDEX ais_dataset_one_default_idx
    ON ais.ais_dataset (is_default)
    WHERE is_default;
