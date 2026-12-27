# Go API

`GET /api/dataset-stats` returns one row per ready AIS dataset, including datasets with zero position reports. It counts voyages, distinct vessel MMSIs, distinct known flags, and position reports. These are raw database counts, so voyages excluded from the map for having too few points are still counted.

`firstPositionAt` and `lastPositionAt` use the AIS observation time and are returned as RFC 3339 UTC timestamps, such as `2026-12-12T09:00:00Z`. The table shows them as `HH:mm` UTC. Both fields are omitted for a dataset with no position reports.

- `cmd/api/main.go` opens the database and starts the HTTP server.
- `cmd/api/handlers.go` defines the HTTP routes and responses.
- `cmd/api/database.go` configures the PostgreSQL pool and queries dataset statistics.
- `go.mod` declares the Go module and pins the PostgreSQL driver.
- `docker/go-api/Dockerfile` builds the service into a small runtime image.

To run locally with Go 1.26 and a working PostgreSQL connection, set `DATABASE_URL` or the standard PostgreSQL `PG*` environment variables. This example connects as `web` to the `vessel_gis` database through the local port-forward on port `5434`.

```bash
export DATABASE_URL='postgresql://web:YOUR_PASSWORD@127.0.0.1:5434/vessel_gis'
cd api-go
go run ./cmd/api
```

Replace `YOUR_PASSWORD` with the PostgreSQL password for `web`. URL-encode reserved characters in the password, such as `@` as `%40`.

```bash
curl -fsS http://127.0.0.1:8080/api/dataset-stats
```

Vite forwards the dataset statistics route to this port. The containerized app routes it through Nginx.
See the [Kubernetes setup](../kubernetes/README.md#4-start-the-api-and-app) for the dedicated database login and deployment.
Docker Compose uses the existing database credentials and the Go service defaults its sessions to read-only.
