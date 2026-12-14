# Docker Compose stack

The stack runs PostgreSQL with PostGIS, the TypeScript API, the built React application, and a Cloudflare Tunnel connector as
separate ARM64-compatible containers. Nginx serves the application and proxies `/api` requests to the API container.

Create the local environment file and replace the example password:

```sh
cd docker
cp .env.example .env
```

Also replace `CLOUDFLARE_TUNNEL_TOKEN` with the token for the `kudamono` tunnel. Keep `docker/.env` private; it is excluded
from Git.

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
./apply-migration.sh ../deck-gl-api/migrations/019_create_encounter_analysis.sql
./apply-migration.sh ../deck-gl-api/migrations/020_update_basemap_style.sql
./apply-migration.sh ../deck-gl-api/migrations/021_update_basemap_hidden_layers.sql
./apply-migration.sh ../deck-gl-api/migrations/022_reset_captures_and_add_dataset_ownership.sql
```

Migration 022 clears existing datasets, voyages, position reports and encounter results. Stop collection before applying it
to an existing database. The migration preserves shared vessel metadata, lookup tables and basemap settings.

To upgrade a Compose database already migrated through 021 and keep its captures, use
`./apply-migration.sh ./migrate-preserve-captures.sql` in place of migration 022. Stop collection first. This alternative
assigns voyages by date, checks that every position report falls within its dataset bounds, and removes only unmatched
voyages with no position reports or encounter references.

The script uses `.env` through Docker Compose and applies `deck-gl-api/migrations/001_create_ais_schema.sql`. To apply a different SQL file, pass its path as the first argument.

Check the tables created in the `ais` schema:

```sh
./check-schema.sh
```

Run a SQL query using the PostgreSQL connection values from `.env`:

```sh
./run_query.sh 'SELECT count(*) FROM ais.ais_dataset;'
```

Check its status and logs:

```sh
docker compose ps
docker compose logs -f postgres api app cloudflared
```

## Cloudflare Tunnel

Create a remotely managed tunnel in Cloudflare named `kudamono`, then copy its token into `docker/.env`:

```env
CLOUDFLARE_TUNNEL_TOKEN=eyJ...
```

In the tunnel's **Routes** tab, add a **Published application** route with:

- Hostname: `vessels.karasu.co.uk`
- Service URL: `http://app:80`

The service name `app` is resolved over the private Compose network. Do not use `localhost`, because from the connector
container that would refer to the connector itself.

Start or restart the connector and check its status:

```sh
docker compose up -d cloudflared
docker compose ps cloudflared
docker compose logs -f cloudflared
```

Once the tunnel reports that it is connected, the application is available at `https://vessels.karasu.co.uk/` without
forwarding ports on the router.

To make `https://karasu.co.uk/vessel-tracks` the public entry point, create a Cloudflare **Redirect Rule** that matches that
path and sends it to `https://vessels.karasu.co.uk/`. Use a temporary `302` while testing, then change it to `301` when the
address is settled.

### Dataset response caching

Successful dataset-specific API responses include cache headers with a five-minute browser TTL and a 24-hour shared-cache
TTL. To let Cloudflare cache these JSON responses, open the `karasu.co.uk` zone and create a **Cache Rule** with:

- Rule name: `Cache AIS dataset responses`
- Hostname equals `vessels.karasu.co.uk`
- URI Path starts with `/api/datasets/`
- Cache eligibility: **Eligible for cache**

Leave the Edge TTL and Browser TTL settings at their defaults so that the response's `Cache-Control` header controls them.
The first request should report `CF-Cache-Status: MISS`; subsequent requests should report `CF-Cache-Status: HIT`.

If data is changed without changing its dataset ID, purge the affected URL in Cloudflare or wait for the cached response to
expire.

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
