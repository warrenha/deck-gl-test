# Go live vessel API

The live API serves Class A AIS data from Open Waters at `ws://127.0.0.1:8081/api/live/ws`.

```sh
cd api-live-go
cp -n .env.example .env
```

Set `DATABASE_URL` in `.env` to your read-only PostgreSQL connection URL. The example URL uses `webro` through the local port-forward on `5434`. You can also export standard PostgreSQL `PG*` variables. The role needs `USAGE` on the `ais` schema and `SELECT` on `ais.mid_country`, `ais.vessel_type`, `ais.vessel_color`, and the `mmsi`, `name`, `imo`, `ship_type`, and `flag` columns of `ais.vessel`. For k3s, run `./kubernetes/db-create-user-ro.sh` from the repository root to grant these permissions to the configured role.

```sh
go run ./cmd/api
```

The example watches the English Channel. Edit `OPEN_WATERS_BBOX` to change the area, using `minLat,minLon,maxLat,maxLon`. `OPEN_WATERS_LOCATION_NAME` labels the area in the logs. The service reads plain `KEY=value` lines from `.env` in the working directory. Environment variables take precedence.

Connect from a second terminal with Node.js 22 or later. Run the same command in two terminals to watch both clients.

```sh
node -e 'const ws = new WebSocket("ws://127.0.0.1:8081/api/live/ws"); ws.onmessage = ({data}) => console.log(data)'
```

The service subscribes to Open Waters at startup and keeps collecting reports with no browsers connected. It retries an interrupted upstream connection. Set `LIVE_HISTORY_DURATION=30m` in `.env` to configure how long positions stay in memory. The default is 30 minutes, and values such as `1h` work too. History builds up from new reports after each restart.

The first message has `type: "history"` and contains the buffered positions in report order for each vessel, with its latest available details. The history can be empty during startup. Regular live messages follow with `vessels`, `voyages`, and `positions`. The server sends at most one live batch per client per second. A metadata update can include the last position with its original timestamp.

`vessels` is an object keyed by MMSI, with metadata for each vessel in the batch. Each record contains `mmsi`, name, IMO, flag, ship type, group, description, and color. The flag comes from `ais.mid_country`, and the type labels and color come from `ais.vessel_type` and `ais.vessel_color`. Vessels without a color match use `#808080`. Other unavailable metadata values appear as `null`.

`voyages` is also keyed by MMSI. Each record contains `mmsi` and the latest reported `destination`, or `null` if unavailable.

Each live batch contains the latest position for each MMSI that reported during that second. The history message combines those batches, so an MMSI can appear more than once in `positions`. Each position contains `mmsi`, coordinates in longitude and latitude order, speed over ground, course over ground, and `observedAt`. Coordinates are rounded to six decimal places, and `observedAt` is in UTC with up to millisecond precision. Use `vessels[position.mmsi]` and `voyages[position.mmsi]` for its vessel and voyage details. Static AIS reports update those details for the vessel's next position batch.

The service loads the flag and vessel type reference tables at startup. While a vessel has no live static report, it looks up the MMSI in `ais.vessel` in the background. It caches matches and misses for five minutes and retries database errors after one minute on a subsequent position report. Live static details take precedence. Restart the service to reload the reference tables.

- `internal/ais/message.go` defines the JSON exchanged with Open Waters.
- `internal/ais/decode.go` decodes Open Waters frames and filters for Class A position and static reports.
- `internal/live/message.go` defines the JSON sent to connected clients.
- `internal/live/vessel-state.go` applies decoded reports to the API's vessel state.
- `internal/live/vessel-cache.go` stores vessel state and builds batches of new positions.
- `internal/live/position-history.go` ages out old reports and builds the first message for new clients.
- `internal/live/hub.go` tracks clients, controls the shared stream, and broadcasts position batches.
- `internal/live/handlers.go` accepts WebSocket connections and writes batches.
- `cmd/api/main.go` loads configuration and starts the HTTP server.
- `internal/lookups/lookups.go` defines the reference tables and resolves flags from MMSIs.
- `internal/lookups/database.go` loads flags, vessel types, and colors from PostgreSQL.
- `cmd/api/openwaters.go` subscribes to the configured area and reads upstream AIS frames.
