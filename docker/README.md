# Docker Compose stack

The stack runs PostgreSQL with PostGIS, the TypeScript API, and the built React application as separate ARM64-compatible
containers. Nginx serves the application and proxies `/api` requests to the API container.

Create the local environment file and replace the example password:

```sh
cd docker
cp .env.example .env
```

Build and start the complete stack:

```sh
docker compose up -d --build
```

The default LAN endpoints are:

- Application: `http://kudamono.local:5173/`
- API: `http://kudamono.local:3001/`

Override `APP_PORT` or `API_PORT` in `docker/.env` if either host port is already in use. PostgreSQL remains bound to
`127.0.0.1` on Kudamono, while the API accesses it over the private Compose network.

Apply the application database migration:

```sh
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
./apply-migration.sh ../deck-gl-api/migrations/012_create_vessel_color.sql
./apply-migration.sh ../deck-gl-api/migrations/013_add_dataset_view_bounds.sql
./apply-migration.sh ../deck-gl-api/migrations/014_create_country.sql
./apply-migration.sh ../deck-gl-api/migrations/015_merge_towing_and_pilot.sql
./apply-migration.sh ../deck-gl-api/migrations/016_allow_multiple_active_datasets.sql
./apply-migration.sh ../deck-gl-api/migrations/017_add_dataset_trail_length_multiplier.sql
./apply-migration.sh ../deck-gl-api/migrations/018_add_default_dataset.sql
```

The script uses `.env` through Docker Compose and applies `deck-gl-api/migrations/001_create_ais_schema.sql`. To apply a different SQL file, pass its path as the first argument.

Check the tables created in the `ais` schema:

```sh
./check-schema.sh
```

Check its status and logs:

```sh
docker compose ps
docker compose logs -f postgres api app
```

Stop the container without deleting its data:

```sh
docker compose down
```

The database is available only on the host at `127.0.0.1:5432`. Its data is stored in the Docker named volume
`deck-gl-test_postgres-data` and is not part of the Git repository.

Verify PostGIS:

```sh
docker compose exec postgres psql -U deck_gl -d deck_gl -c "SELECT PostGIS_Full_Version();"
```

Initialization scripts only run when the database volume is empty. If PostgreSQL was already started before PostGIS was added, enable the extension in the existing database:

```sh
docker compose exec postgres psql -U deck_gl -d deck_gl -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```
