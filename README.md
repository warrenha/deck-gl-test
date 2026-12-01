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
- `GET /api/voyages?date=YYYY-MM-DD`

The voyages response contains one trip per daily vessel voyage with at least two recorded positions. Each waypoint timestamp
is based on when the importer received the report and is expressed as seconds from the response's `timeOrigin`. This makes the
animation follow the capture session rather than older observation times returned by the initial snapshot, while avoiding
large Unix timestamps in deck.gl's `TripsLayer`.

The frontend continuously replays the voyages as animated deck.gl tracks whose tails fade with time. It uses
`http://localhost:3001` by default; copy `deck-gl-app/.env.example` to `deck-gl-app/.env` and change `VITE_API_URL` when the API
runs on another host.

The active basemap, initial bounds, padding, and MapLibre paint/layout overrides are stored in `app.basemap`. Apply migration
`007_create_basemap.sql` before starting this version of the API.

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
