FROM postgres:18-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        ca-certificates \
        postgresql-$PG_MAJOR-postgis-3 \
        postgresql-$PG_MAJOR-postgis-3-scripts \
    && rm -rf /var/lib/apt/lists/*

COPY initdb/10-postgis.sql /docker-entrypoint-initdb.d/10-postgis.sql
