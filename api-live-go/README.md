# Go live vessel API

The live API serves Class A AIS data from Open Waters at `ws://127.0.0.1:8081/api/live/ws`.

```sh
cd api-live-go
cp -n .env.example .env
```

Set `DATABASE_URL` in `.env` to your read-only PostgreSQL connection URL. The example URL uses `webro` through the local port-forward on `5434`. You can also export standard PostgreSQL `PG*` variables. The role needs `USAGE` on the `ais` schema and `SELECT` on `ais.mid_country`, `ais.vessel_type`, and `ais.vessel_color`. For k3s, `kubernetes/db-create-user-ro.sh` includes those grants.

```sh
go run ./cmd/api
```

The example watches the English Channel. Edit `OPEN_WATERS_BBOX` to change the area, using `minLat,minLon,maxLat,maxLon`. `OPEN_WATERS_LOCATION_NAME` labels the area in the logs. The service reads plain `KEY=value` lines from `.env` in the working directory. Environment variables take precedence.

Connect from a second terminal with Node.js 22 or later. Run the same command in two terminals to watch both clients.

```sh
node -e 'const ws = new WebSocket("ws://127.0.0.1:8081/api/live/ws"); ws.onmessage = ({data}) => console.log(data)'
```

The first client opens a shared subscription to live reports from Open Waters. The service logs the upstream handshake and first AIS report. When the last client leaves, the service closes the upstream socket and clears the vessel cache. It retries interruptions while there are clients.

Clients receive messages as new position reports arrive. Each message contains `vessels`, `voyages`, and `positions`. The server sends at most one batch per client per second and skips ticks with no new positions.

`vessels` is an object keyed by MMSI, with metadata for each vessel in the batch. Each record contains `mmsi`, name, IMO, flag, ship type, group, description, and color. The flag comes from `ais.mid_country`, and the type labels and color come from `ais.vessel_type` and `ais.vessel_color`. Vessels without a color match use `#808080`. Other unavailable metadata values appear as `null`.

`voyages` is also keyed by MMSI. Each record contains `mmsi` and the latest reported `destination`, or `null` if unavailable.

`positions` is an array with the latest position for each MMSI that reported during the batch. Each position contains `mmsi`, coordinates in longitude and latitude order, speed over ground, course over ground, and `observedAt`. Coordinates are rounded to six decimal places, and `observedAt` is in UTC with up to millisecond precision. Use `vessels[position.mmsi]` and `voyages[position.mmsi]` for its vessel and voyage details. Static AIS reports update those details for the vessel's next position batch.

The service loads the lookups at startup and closes the database connection. Restart the service to pick up lookup changes.

- `internal/ais/message.go` defines the JSON exchanged with Open Waters.
- `internal/ais/decode.go` decodes Open Waters frames and filters for Class A position and static reports.
- `internal/live/message.go` defines the JSON sent to connected clients.
- `internal/live/vessel-state.go` applies decoded reports to the API's vessel state.
- `internal/live/vessel-cache.go` stores vessel state and builds batches of new positions.
- `internal/live/hub.go` tracks clients, controls the shared stream, and broadcasts position batches.
- `internal/live/handlers.go` accepts WebSocket connections and writes batches.
- `cmd/api/main.go` loads configuration and starts the HTTP server.
- `internal/lookups/lookups.go` defines the reference tables and resolves flags from MMSIs.
- `internal/lookups/database.go` loads flags, vessel types, and colors from PostgreSQL.
- `cmd/api/openwaters.go` subscribes to the configured area and reads upstream AIS frames.
