BEGIN;

LOCK TABLE ais.ais_dataset, ais.vessel_voyage, ais.position_report IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM ais.ais_dataset GROUP BY voyage_date HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'More than one dataset has the same voyage date';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM ais.position_report p
        JOIN ais.vessel_voyage v ON v.id = p.voyage_id
        LEFT JOIN ais.ais_dataset d ON d.voyage_date = v.voyage_date
        WHERE d.id IS NULL
           OR NOT ST_Covers(
               ST_MakeEnvelope(d.bounds[1], d.bounds[2], d.bounds[3], d.bounds[4], 4326),
               p.position
           )
    ) THEN
        RAISE EXCEPTION 'Some position reports have no dataset for their date or lie outside its bounds';
    END IF;

    IF to_regclass('analysis.vessel_encounter') IS NOT NULL THEN
        IF EXISTS (
            SELECT 1
            FROM analysis.vessel_encounter e
            JOIN ais.vessel_voyage v ON v.id IN (e.voyage_a_id, e.voyage_b_id)
            WHERE NOT EXISTS (
                SELECT 1 FROM ais.ais_dataset d WHERE d.voyage_date = v.voyage_date
            )
        ) THEN
            RAISE EXCEPTION 'An encounter references a voyage with no dataset for its date';
        END IF;
    END IF;
END
$$;

ALTER TABLE ais.ais_dataset
    DROP CONSTRAINT ais_dataset_location_date_key,
    ADD COLUMN status text NOT NULL DEFAULT 'ready'
        CHECK (status IN ('importing', 'ready', 'failed'));

ALTER TABLE ais.ais_dataset
    ALTER COLUMN status SET DEFAULT 'importing';

ALTER TABLE ais.vessel_voyage
    ADD COLUMN dataset_id bigint REFERENCES ais.ais_dataset (id) ON DELETE CASCADE;

UPDATE ais.vessel_voyage v
SET dataset_id = d.id
FROM ais.ais_dataset d
WHERE d.voyage_date = v.voyage_date;

-- The checks above ensure that unmatched voyages have no positions or encounters.
DELETE FROM ais.vessel_voyage WHERE dataset_id IS NULL;

ALTER TABLE ais.vessel_voyage
    ALTER COLUMN dataset_id SET NOT NULL,
    DROP CONSTRAINT vessel_voyage_mmsi_voyage_date_key,
    ADD CONSTRAINT vessel_voyage_dataset_mmsi_date_key UNIQUE (dataset_id, mmsi, voyage_date);

ALTER TABLE ais.position_report
    DROP CONSTRAINT position_report_event_id_key,
    ADD CONSTRAINT position_report_voyage_event_id_key UNIQUE (voyage_id, event_id);

COMMIT;
