ALTER TABLE ais.ais_dataset
    ADD COLUMN trail_length_multiplier numeric(4, 2) NOT NULL DEFAULT 1.0
        CHECK (trail_length_multiplier > 0);

UPDATE ais.ais_dataset
SET trail_length_multiplier = 2.0,
    updated_at = now()
WHERE location_name = 'English Channel';
