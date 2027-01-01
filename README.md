# deck-gl-test

TypeScript pnpm workspace containing the map frontend, API, and command-line tool.

## Workspaces

- `deck-gl-app` — Vite, React, MapLibre, and deck.gl frontend
- `deck-gl-api` — Node.js HTTP API
- `ais-websocket-db-tool` — Node.js command-line tool

## Commands

Install all workspace dependencies from the repository root:

```sh
pnpm install
```

Run an individual workspace:

```sh
pnpm dev:app
pnpm dev:api
pnpm dev:tool
```

The AIS tool's database setup and bounded-run options are documented in
[`ais-websocket-db-tool/README.md`](ais-websocket-db-tool/README.md).

Build or type-check every workspace:

```sh
pnpm build
pnpm typecheck
```

Copy `deck-gl-api/.env.example` to `deck-gl-api/.env` and set its PostgreSQL connection string before starting the API.
The API listens on port `3001` by default and exposes:

- `GET /health`
- `GET /api/basemap`
- `GET /api/datasets`
- `GET /api/datasets/:id/voyages`
- `GET /api/datasets/:id/vessel-type-breakdown`
- `GET /api/datasets/:id/country-breakdown`

The voyages response contains one trip per daily vessel voyage with at least two recorded positions. Each waypoint timestamp
is based on when the importer received the report and is expressed as seconds from the response's `timeOrigin`. This makes the
animation follow the capture session rather than older observation times returned by the initial snapshot, while avoiding
large Unix timestamps in deck.gl's `TripsLayer`.

The frontend continuously replays the voyages as animated deck.gl tracks whose tails fade with time. Development requests
use Vite's `/api` proxy by default. Copy `deck-gl-app/.env.example` to `deck-gl-app/.env` and set `VITE_API_URL` when the API
runs on another host.

To try the Live data source in Vite, run `pnpm dev:api`, `./api-live-go/scripts/run-live-api.sh`, and `pnpm dev:app`
in separate terminals on the same machine. The TypeScript API supplies the basemap and saved datasets on port `3001`.
The [Go live API](api-live-go/README.md) supplies the WebSocket on port `8081`. In the Vite app, select **Live** to
open the English Channel map. Class A vessels appear in grey until their type is known, then use the color from the API.
Moving vessels leave 15-minute fading trails with a square at the last reported position. Near-stationary vessels appear as dots.

The active basemap, initial bounds, padding, MapLibre paint/layout overrides, and hidden layer IDs are stored in
`app.basemap`. Apply migration `007_create_basemap.sql`, followed by `010_add_basemap_hide_layers.sql`, before starting this
version of the API. Migration 010 moves simple `visibility: none` overrides into `style_hide_layers` automatically.

Available AIS captures are stored in `ais.ais_dataset`. Their dates and bounds determine which position reports the API
returns and where the frontend initially fits the map. Multiple rows can be active and displayed in the dataset selector;
one active row can be marked as the default.

The AIS WebSocket tool upserts active dataset rows after each cleanly completed run using `OPEN_WATERS_LOCATION_NAME` and
`OPEN_WATERS_BBOX` from its `.env` without disabling existing datasets.

AIS ship type codes and application groups are stored in `ais.vessel_type`, populated from ITU-R M.1371-6 by migration
`011_create_vessel_type.sql`.

To change the default dataset shown when the app opens:

```sql
BEGIN;
UPDATE ais.ais_dataset SET is_default = false WHERE is_default;
UPDATE ais.ais_dataset SET is_default = true
WHERE location_name = 'Another location'
  AND voyage_date = DATE '2026-12-01'
  AND is_active;
COMMIT;
```

To switch basemaps after inserting another configuration, clear the current selection and activate the desired row in one
transaction, then reload the frontend:

```sql
BEGIN;
UPDATE app.basemap SET is_active = false WHERE is_active;
UPDATE app.basemap SET is_active = true WHERE name = 'Another basemap';
COMMIT;
```

## PostgreSQL and PostGIS

The tracked Docker Compose configuration is in [`docker`](docker/README.md). It builds an ARM64-compatible PostgreSQL 18 image with PostGIS. Its password and database volume are intentionally excluded from Git.
