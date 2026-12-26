package main

import (
	"context"
	"errors"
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

func openDatabase() (*pgxpool.Pool, error) {
	// An empty DATABASE_URL lets pgx read the standard PGHOST, PGUSER, etc.
	config, err := pgxpool.ParseConfig(os.Getenv("DATABASE_URL"))
	if err != nil {
		return nil, errors.New("invalid PostgreSQL connection settings")
	}
	config.MaxConns = 4
	config.ConnConfig.RuntimeParams["default_transaction_read_only"] = "on"

	// Share one concurrency-safe pool across all HTTP requests.
	pool, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		return nil, errors.New("unable to create PostgreSQL connection pool")
	}
	return pool, nil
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
