ALTER TABLE ais.vessel
    DROP COLUMN IF EXISTS particulars,
    DROP COLUMN IF EXISTS provenance,
    DROP COLUMN IF EXISTS sources;
