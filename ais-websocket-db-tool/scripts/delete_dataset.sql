-- Preview by default. Pass -v apply=true when invoking this file directly to commit.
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
    SELECT id AS target_id, status = 'importing' AS is_importing
    FROM ais.ais_dataset
    WHERE id = :'dataset_id'::bigint
    FOR UPDATE
    \gset
    \if :is_importing
        DO $$ BEGIN RAISE EXCEPTION 'Dataset is still importing'; END; $$;
    \endif
\else
    SELECT id AS target_id
    FROM ais.ais_dataset
    WHERE id = :'dataset_id'::bigint
    \gset
\endif

SELECT d.id, d.location_name, d.voyage_date, d.status, d.is_active, d.is_default,
       (SELECT count(*)
        FROM ais.position_report AS r
        JOIN ais.vessel_voyage AS v ON v.id = r.voyage_id
        WHERE v.dataset_id = d.id) AS position_reports_to_delete,
       (SELECT count(*) FROM ais.vessel_voyage AS v WHERE v.dataset_id = d.id) AS voyages_to_delete
FROM ais.ais_dataset AS d
WHERE d.id = :target_id;

\if :apply
    DELETE FROM ais.ais_dataset WHERE id = :target_id;
    COMMIT;
\else
    ROLLBACK;
    \echo Preview only.
\endif
