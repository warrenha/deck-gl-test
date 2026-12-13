package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type datasetStats struct {
	ID              string     `json:"id"`
	LocationName    string     `json:"locationName"`
	VoyageDate      string     `json:"voyageDate"`
	VoyageCount     int64      `json:"voyageCount"`
	VesselCount     int64      `json:"vesselCount"`
	FlagCount       int64      `json:"flagCount"`
	PositionCount   int64      `json:"positionCount"`
	FirstPositionAt *time.Time `json:"firstPositionAt,omitempty"`
	LastPositionAt  *time.Time `json:"lastPositionAt,omitempty"`
}

// Count positions per voyage first so each voyage contributes only one row to the dataset summary.
const datasetStatsSQL = `
	SELECT d.id::text, d.location_name, d.voyage_date::text,
	       count(v.id), count(DISTINCT v.mmsi), count(DISTINCT NULLIF(upper(btrim(ship.flag)), '')),
	       coalesce(sum(positions.report_count), 0)::bigint,
	       min(positions.first_at), max(positions.last_at)
	FROM ais.ais_dataset AS d
	LEFT JOIN ais.vessel_voyage AS v ON v.dataset_id = d.id
	LEFT JOIN ais.vessel AS ship ON ship.mmsi = v.mmsi
	LEFT JOIN LATERAL (
		SELECT count(*) AS report_count, min(r.observed_at) AS first_at, max(r.observed_at) AS last_at
		FROM ais.position_report AS r
		WHERE r.voyage_id = v.id
	) AS positions ON true
	WHERE d.status = 'ready'
	GROUP BY d.id
	ORDER BY d.voyage_date ASC, min(positions.first_at) ASC NULLS LAST, d.id ASC
`

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	// An empty DATABASE_URL lets pgx read the standard PGHOST, PGUSER, etc.
	config, err := pgxpool.ParseConfig(os.Getenv("DATABASE_URL"))
	if err != nil {
		return errors.New("invalid PostgreSQL connection settings")
	}
	config.MaxConns = 4
	config.ConnConfig.RuntimeParams["default_transaction_read_only"] = "on"

	// Share one concurrency-safe pool across all HTTP requests.
	pool, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		return errors.New("unable to create PostgreSQL connection pool")
	}
	defer pool.Close()

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("GET /ready", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := pool.Ping(ctx); err != nil {
			http.Error(w, "Database unavailable", http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("GET /api/dataset-stats", func(w http.ResponseWriter, r *http.Request) {
		// The HTTP request context cancels the query if the client disconnects.
		ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
		defer cancel()

		stats, err := queryDatasetStats(ctx, pool)
		if err != nil {
			log.Printf("query dataset statistics: %v", err)
			http.Error(w, "Unable to load dataset statistics", http.StatusServiceUnavailable)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		if err := json.NewEncoder(w).Encode(stats); err != nil {
			log.Printf("write dataset statistics: %v", err)
		}
	})

	server := &http.Server{
		Addr:              ":8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      15 * time.Second,
	}
	log.Printf("go-api listening on %s", server.Addr)
	return server.ListenAndServe()
}

func queryDatasetStats(ctx context.Context, pool *pgxpool.Pool) ([]datasetStats, error) {
	rows, err := pool.Query(ctx, datasetStatsSQL)
	if err != nil {
		return nil, err
	}
	defer rows.Close() // Return the connection to the pool even if scanning fails.

	// An empty slice is encoded as [] in JSON.
	stats := make([]datasetStats, 0)
	for rows.Next() {
		var item datasetStats
		if err := rows.Scan(
			&item.ID, &item.LocationName, &item.VoyageDate,
			&item.VoyageCount, &item.VesselCount, &item.FlagCount, &item.PositionCount,
			&item.FirstPositionAt, &item.LastPositionAt,
		); err != nil {
			return nil, err
		}
		if item.FirstPositionAt != nil {
			*item.FirstPositionAt = item.FirstPositionAt.UTC()
		}
		if item.LastPositionAt != nil {
			*item.LastPositionAt = item.LastPositionAt.UTC()
		}
		stats = append(stats, item)
	}
	return stats, rows.Err()
}
