# Go live vessel API

The live API serves Class A AIS data from Open Waters at `ws://127.0.0.1:8081/api/live/ws`.

```sh
cd go-live-api
cp -n .env.example .env
```

Set `DATABASE_URL` in `.env` to your read-only PostgreSQL connection URL. The example URL uses `webro` through the local port-forward on `5434`. You can also export standard PostgreSQL `PG*` variables. The role needs `USAGE` on the `ais` schema and `SELECT` on `ais.mid_country` and `ais.vessel_type`. For k3s, `kubernetes/db-create-user-ro.sh` includes those grants.

```sh
go run ./cmd/api
```

The example watches the English Channel. Edit `OPEN_WATERS_BBOX` to change the area, using `minLat,minLon,maxLat,maxLon`. `OPEN_WATERS_LOCATION_NAME` labels the area in the logs. The service reads plain `KEY=value` lines from `.env` in the working directory. Environment variables take precedence.

Connect from a second terminal with Node.js 22 or later. Run the same command in two terminals to watch both clients.

```sh
node -e 'const ws = new WebSocket("ws://127.0.0.1:8081/api/live/ws"); ws.onmessage = ({data}) => console.log(data)'
```

The first client opens a shared upstream subscription and requests a snapshot from Open Waters. The service logs the upstream handshake and first AIS report. When the last client leaves, the service closes the upstream socket and clears the vessel cache. It retries interruptions while there are clients. Run `go run ./cmd/api -sample` to use synthetic reports and a small sample lookup without PostgreSQL or Open Waters.

The first message is a `snapshot` with the vessels that have a position. An `update` contains vessels that changed since the previous tick. Both messages have a `type` and a `vessels` array. The server sends at most one batch per client per second. Within that batch each MMSI appears once, with the latest position and available vessel details.

Each vessel includes an `imo` field, which is `null` until a static AIS report supplies a number. The `flag` field is derived from the MMSI and `ais.mid_country`. A static AIS report supplies `shipType`, and `ais.vessel_type` supplies `shipTypeGroup` and `shipTypeDescription`. Unavailable values appear as `null`. The service loads both lookup tables at startup and closes the database connection. Restart the service to pick up lookup changes.

- `cmd/api/ais.go` decodes Class A position and static reports and merges them into vessel state.
- `cmd/api/database.go` loads the flag and vessel type lookup tables from PostgreSQL.
- `cmd/api/hub.go` tracks clients, controls the lifetime of the shared stream, and builds snapshots and updates.
- `cmd/api/handlers.go` accepts WebSocket connections and writes batches.
- `cmd/api/openwaters.go` subscribes to the configured area and reads upstream AIS frames.
- `cmd/api/sample.go` supplies repeating synthetic reports, including a Class B report to demonstrate the filter.
