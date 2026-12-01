ALTER TABLE app.ais_dataset
    SET SCHEMA ais;

ALTER TABLE ais.ais_dataset
    RENAME COLUMN name TO location_name;

ALTER TABLE ais.ais_dataset
    DROP CONSTRAINT ais_dataset_name_key;

UPDATE ais.ais_dataset
SET location_name = 'English Channel',
    updated_at = now()
WHERE location_name = 'English Channel 2026-11-30';

ALTER TABLE ais.ais_dataset
    ADD CONSTRAINT ais_dataset_location_date_key
    UNIQUE (location_name, voyage_date);
