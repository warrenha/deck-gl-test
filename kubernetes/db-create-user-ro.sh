#!/usr/bin/env bash

set -euo pipefail

script_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
env_file="${1:-$script_directory/postgres.env}"

if [[ ! -f "$env_file" ]]; then
    echo "Missing PostgreSQL environment file: $env_file" >&2
    exit 1
fi

read_env_value() {
    awk -v key="$1=" '{ sub(/\r$/, "") } index($0, key) == 1 { print substr($0, length(key) + 1); exit }' "$env_file"
}

ro_user="$(read_env_value POSTGRES_USER_RO)"
ro_password="$(read_env_value POSTGRES_PASSWORD_RO)"

if [[ ! "$ro_user" =~ ^[a-z_][a-z0-9_]{0,62}$ ]]; then
    echo "Set POSTGRES_USER_RO to a lowercase PostgreSQL role name in $env_file." >&2
    exit 1
fi

if [[ -z "$ro_password" || "$ro_password" == replace-with-* ]]; then
    echo "Set POSTGRES_PASSWORD_RO in $env_file." >&2
    exit 1
fi

# The validated name consists only of lowercase identifier characters.
sql=$(cat <<SQL
DO \$\$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = '$ro_user') THEN
        CREATE ROLE "$ro_user" LOGIN;
    END IF;
END;
\$\$;

GRANT USAGE ON SCHEMA ais TO "$ro_user";
GRANT SELECT ON ais.ais_dataset, ais.vessel_voyage, ais.position_report TO "$ro_user";
GRANT SELECT (mmsi, flag, name, imo, ship_type) ON ais.vessel TO "$ro_user";
GRANT SELECT ON ais.mid_country, ais.vessel_type, ais.vessel_color TO "$ro_user";
SQL
)

# Without a TTY, psql reads both password entries from stdin.
printf '%s\n%s\n' "$ro_password" "$ro_password" |
    kubectl exec -i -n vessels statefulset/postgres -- sh -c '
        if [ "$1" = "$POSTGRES_USER" ]; then
            echo "The read-only role must differ from the PostgreSQL owner." >&2
            exit 1
        fi
        exec psql -X -w --single-transaction -v ON_ERROR_STOP=1 \
            -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "$2" -c "\password $1"
    ' sh "$ro_user" "$sql"
