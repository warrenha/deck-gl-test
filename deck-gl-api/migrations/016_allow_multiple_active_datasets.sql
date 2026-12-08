DROP INDEX ais.ais_dataset_one_active_idx;

UPDATE ais.ais_dataset
SET is_active = true,
    updated_at = now()
WHERE location_name IN ('English Channel', 'Singapore');

CREATE INDEX ais_dataset_active_idx
    ON ais.ais_dataset (location_name, voyage_date)
    WHERE is_active;
