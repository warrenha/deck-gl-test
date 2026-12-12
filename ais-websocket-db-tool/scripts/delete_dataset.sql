-- From the repository root, with the Kubernetes port-forward running on Kudamono:
--   psql -X -h 127.0.0.1 -p 5434 -U deck_gl -d deck_gl -v dataset_id=123 -f ais-websocket-db-tool/scripts/delete_dataset.sql
-- Review the preview, then repeat with -v apply=true to commit the deletion.
\set ON_ERROR_STOP on
\if :{?dataset_id}
\else
    \echo Supply a dataset ID with -v dataset_id=123.
    \quit
\endif
\if :{?apply}
\else
    \set apply false
\endif

BEGIN ISOLATION LEVEL REPEATABLE READ;

\if :apply
    SET LOCAL lock_timeout = '5s';
    LOCK TABLE ais.ais_dataset, ais.vessel_voyage, ais.position_report,
               analysis.encounter_analysis_run, analysis.vessel_encounter
        IN SHARE ROW EXCLUSIVE MODE;
\endif

-- With ON_ERROR_STOP, \gset stops the script if the dataset ID doesn't exist.
SELECT id AS target_id
FROM ais.ais_dataset
WHERE id = :'dataset_id'::bigint
\gset

-- Match the API's voyage date and collection bounds. Other datasets reuse
-- positions in their own bounds, even when currently inactive.
CREATE TEMP TABLE reports_to_delete ON COMMIT DROP AS
WITH target AS (
    SELECT voyage_date, ST_MakeEnvelope(bounds[1], bounds[2], bounds[3], bounds[4], 4326) AS area
    FROM ais.ais_dataset
    WHERE id = :target_id
), other_areas AS (
    SELECT ST_MakeEnvelope(d.bounds[1], d.bounds[2], d.bounds[3], d.bounds[4], 4326) AS area
    FROM ais.ais_dataset AS d
    JOIN target AS t ON t.voyage_date = d.voyage_date
    WHERE d.id <> :target_id
)
SELECT r.id, r.voyage_id
FROM target AS t
JOIN ais.vessel_voyage AS v ON v.voyage_date = t.voyage_date
JOIN ais.position_report AS r ON r.voyage_id = v.id
WHERE ST_Intersects(r.position, t.area)
  AND NOT EXISTS (
      SELECT 1 FROM other_areas AS a WHERE ST_Intersects(r.position, a.area)
  );

CREATE UNIQUE INDEX ON reports_to_delete (id);
ANALYZE reports_to_delete;

-- Only remove affected voyages that would have no positions left. Preserve
-- voyages referenced by encounter results belonging to another dataset.
CREATE TEMP TABLE voyages_to_delete ON COMMIT DROP AS
SELECT d.voyage_id AS id
FROM (SELECT DISTINCT voyage_id FROM reports_to_delete) AS d
WHERE NOT EXISTS (
    SELECT 1
    FROM ais.position_report AS r
    WHERE r.voyage_id = d.voyage_id
      AND NOT EXISTS (SELECT 1 FROM reports_to_delete AS x WHERE x.id = r.id)
)
AND NOT EXISTS (
    SELECT 1
    FROM analysis.vessel_encounter AS e
    JOIN analysis.encounter_analysis_run AS a ON a.id = e.analysis_run_id
    WHERE a.dataset_id <> :target_id
      AND d.voyage_id IN (e.voyage_a_id, e.voyage_b_id)
);

SELECT id, location_name, voyage_date, is_active, is_default,
       (SELECT count(*) FROM reports_to_delete) AS position_reports_to_delete,
       (SELECT count(*) FROM voyages_to_delete) AS voyages_to_delete,
       (SELECT count(*) FROM analysis.encounter_analysis_run WHERE dataset_id = :target_id)
           AS analysis_runs_to_delete
FROM ais.ais_dataset
WHERE id = :target_id;

\if :apply
    DELETE FROM ais.position_report AS r USING reports_to_delete AS d WHERE r.id = d.id;
    -- The dataset's encounter analysis runs and their results cascade.
    DELETE FROM ais.ais_dataset WHERE id = :target_id;
    DELETE FROM ais.vessel_voyage AS v USING voyages_to_delete AS d WHERE v.id = d.id;
    COMMIT;
\else
    ROLLBACK;
    \echo Preview only. Repeat with -v apply=true to commit.
\endif
