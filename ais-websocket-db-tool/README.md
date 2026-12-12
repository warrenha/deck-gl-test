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

Apply the migrations through 022 using the [Docker](../docker/README.md) or [Kubernetes](../kubernetes/README.md) instructions.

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

Set `OPEN_WATERS_LOCATION_NAME` in `.env` to the human-readable location name for the capture. Each run creates its own
dataset before connecting to OpenWaters and logs the new dataset ID. The dataset date is the UTC date the run started.
A successful run becomes ready and appears in the app if it saved positions. Failed runs can be inspected by ID.

From the repository root, preview or delete a dataset and its voyages and positions using that ID:

```sh
./ais-websocket-db-tool/scripts/preview_delete_data.sh 123
./ais-websocket-db-tool/scripts/delete_data.sh 123
```

Both scripts use the collector's `.env`. Deletion is refused while the dataset status is `importing`. If a process
was forcibly killed, verify that it has stopped before marking its dataset `failed` in PostgreSQL.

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
