BEGIN;

DROP TABLE IF EXISTS analysis.vessel_encounter;
DROP TABLE IF EXISTS analysis.encounter_analysis_run;
DROP SCHEMA IF EXISTS analysis;

-- Legacy captures do not record which collection owns each position report.
-- Keep the identity sequences so deleted dataset IDs cannot be reused.
TRUNCATE ais.position_report, ais.vessel_voyage, ais.ais_dataset;

ALTER TABLE ais.ais_dataset
    DROP CONSTRAINT ais_dataset_location_date_key,
    ADD COLUMN status text NOT NULL DEFAULT 'importing'
        CHECK (status IN ('importing', 'ready', 'failed'));

ALTER TABLE ais.vessel_voyage
    DROP CONSTRAINT vessel_voyage_mmsi_voyage_date_key,
    ADD COLUMN dataset_id bigint NOT NULL REFERENCES ais.ais_dataset (id) ON DELETE CASCADE,
    ADD CONSTRAINT vessel_voyage_dataset_mmsi_date_key UNIQUE (dataset_id, mmsi, voyage_date);

ALTER TABLE ais.position_report
    DROP CONSTRAINT position_report_event_id_key,
    ADD CONSTRAINT position_report_voyage_event_id_key UNIQUE (voyage_id, event_id);

COMMIT;
