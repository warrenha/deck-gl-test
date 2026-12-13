#!/usr/bin/env bash

set -euo pipefail

sql=$(cat <<'SQL'
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'webro') THEN
        CREATE ROLE webro LOGIN;
    END IF;
END;
$$;

GRANT USAGE ON SCHEMA ais TO webro;
GRANT SELECT ON ais.ais_dataset, ais.vessel_voyage, ais.position_report TO webro;
GRANT SELECT (mmsi, flag) ON ais.vessel TO webro;
SQL
)

# psql prompts securely in the terminal rather than taking the password as an argument.
exec kubectl exec -it -n vessels statefulset/postgres -- \
    sh -c 'exec psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$1" -c "$2"' \
    sh "$sql" '\password webro'
