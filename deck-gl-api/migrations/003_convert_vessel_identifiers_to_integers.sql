BEGIN;

ALTER TABLE ais.vessel_voyage
    DROP CONSTRAINT vessel_voyage_mmsi_fkey;

ALTER TABLE ais.vessel
    DROP CONSTRAINT vessel_mmsi_check,
    DROP CONSTRAINT vessel_imo_check;

ALTER TABLE ais.vessel
    ALTER COLUMN mmsi TYPE integer USING mmsi::integer,
    ALTER COLUMN imo TYPE integer USING imo::integer;

ALTER TABLE ais.vessel_voyage
    ALTER COLUMN mmsi TYPE integer USING mmsi::integer;

ALTER TABLE ais.vessel
    ADD CONSTRAINT vessel_mmsi_check
        CHECK (mmsi BETWEEN 100000000 AND 999999999),
    ADD CONSTRAINT vessel_imo_check
        CHECK (imo IS NULL OR imo BETWEEN 1 AND 9999999);

ALTER TABLE ais.vessel_voyage
    ADD CONSTRAINT vessel_voyage_mmsi_fkey
        FOREIGN KEY (mmsi)
        REFERENCES ais.vessel (mmsi);

COMMIT;
