ALTER TABLE ais.position_report
    ADD COLUMN event_id text;

-- Keep the migration usable if the demo database already contains positions.
UPDATE ais.position_report
SET event_id = 'legacy-' || id
WHERE event_id IS NULL;

ALTER TABLE ais.position_report
    ALTER COLUMN event_id SET NOT NULL;

ALTER TABLE ais.position_report
    ADD CONSTRAINT position_report_event_id_key UNIQUE (event_id);
