# AIS WebSocket database tool

This tool subscribes to the OpenWaters native AIS WebSocket, requests an initial
snapshot, keeps Class A position and static-data messages, and writes them to
the PostGIS database.

Vessel flags are derived from the MMSI's ITU Maritime Identification Digits
using the `ais.mid_country` database table.

Create its local environment file and set the PostgreSQL password:

```sh
cp ais-websocket-db-tool/.env.example ais-websocket-db-tool/.env
```

Apply both migrations from the `docker` directory:

```sh
cd docker
./apply-migration.sh
./apply-migration.sh ../deck-gl-api/migrations/002_add_position_event_id.sql
./apply-migration.sh ../deck-gl-api/migrations/003_convert_vessel_identifiers_to_integers.sql
./apply-migration.sh ../deck-gl-api/migrations/004_drop_unused_vessel_metadata.sql
./apply-migration.sh ../deck-gl-api/migrations/005_classify_special_mmsi.sql
./apply-migration.sh ../deck-gl-api/migrations/006_create_mid_country.sql
./apply-migration.sh ../deck-gl-api/migrations/007_create_basemap.sql
./apply-migration.sh ../deck-gl-api/migrations/008_create_ais_dataset.sql
./apply-migration.sh ../deck-gl-api/migrations/009_move_ais_dataset.sql
./apply-migration.sh ../deck-gl-api/migrations/010_add_basemap_hide_layers.sql
./apply-migration.sh ../deck-gl-api/migrations/011_create_vessel_type.sql
cd ..
```

Run for two minutes from the repository root:

```sh
pnpm dev:tool -- --minutes 2
```

The shorter positional form is also supported:

```sh
pnpm dev:tool -- 2
```

If the duration is omitted, the tool runs until `Ctrl-C`. The default bounding
box covers the English Channel and can be changed in `.env`.

Set `OPEN_WATERS_LOCATION_NAME` in `.env` to the human-readable location name for the capture. When a run completes cleanly,
the tool upserts an `ais.ais_dataset` row for each voyage date it received and makes the newest date active. The stored
location name does not include the date.

After the run, inspect the row counts on `kudamono` with:

```sh
cd docker
docker compose exec postgres psql -U deck_gl -d deck_gl -c \
    "SELECT 'vessels' AS item, count(*) FROM ais.vessel
     UNION ALL
     SELECT 'voyages', count(*) FROM ais.vessel_voyage
     UNION ALL
     SELECT 'positions', count(*) FROM ais.position_report;"
```
