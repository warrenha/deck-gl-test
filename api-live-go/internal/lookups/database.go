package lookups

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// Opens a read-only pool for reference tables and vessel metadata.
func OpenPostgres(ctx context.Context, databaseURL string) (*pgxpool.Pool, error) {
	// An empty DATABASE_URL lets pgx read PGHOST, PGUSER, and the other PG variables.
	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, errors.New("invalid PostgreSQL connection settings")
	}
	config.ConnConfig.RuntimeParams["default_transaction_read_only"] = "on"
	config.MaxConns = 1
	return pgxpool.NewWithConfig(ctx, config)
}

// Loads reference tables before the live feed starts.
func LoadFromPostgres(
	ctx context.Context,
	pool *pgxpool.Pool,
) (Tables, error) {
	countries, err := queryCountries(ctx, pool)
	if err != nil {
		return Tables{}, fmt.Errorf("load ais.mid_country: %w", err)
	}
	types, err := queryVesselTypes(ctx, pool)
	if err != nil {
		return Tables{}, fmt.Errorf("load vessel types and colors: %w", err)
	}
	return Tables{Countries: countries, Types: types}, nil
}

func queryCountries(
	ctx context.Context,
	pool *pgxpool.Pool,
) (map[int]string, error) {
	rows, err := pool.Query(ctx, `SELECT mid, country_code FROM ais.mid_country`)
	if err != nil {
		return nil, err
	}
	countries := make(map[int]string)
	var mid int
	var country string
	_, err = pgx.ForEachRow(rows, []any{&mid, &country}, func() error {
		countries[mid] = country
		return nil
	})
	return countries, err
}

func queryVesselTypes(
	ctx context.Context,
	pool *pgxpool.Pool,
) (map[int]VesselType, error) {
	rows, err := pool.Query(ctx, `
		SELECT t.code, t.group_name, t.description, COALESCE(c.color, $1)
		FROM ais.vessel_type AS t
		LEFT JOIN ais.vessel_color AS c ON c.group_name = t.group_name
	`, DefaultVesselColor)
	if err != nil {
		return nil, err
	}
	types := make(map[int]VesselType)
	var code int
	var kind VesselType
	_, err = pgx.ForEachRow(rows, []any{&code, &kind.Group, &kind.Description, &kind.Color}, func() error {
		types[code] = kind
		return nil
	})
	return types, err
}

// Reads the stored details for an MMSI, or returns empty details if it is missing.
func QueryVessel(ctx context.Context, pool *pgxpool.Pool, mmsi int) (VesselDetails, error) {
	var v VesselDetails
	err := pool.QueryRow(ctx, `
		SELECT NULLIF(btrim(name), ''), imo, ship_type, NULLIF(btrim(flag), '')
		FROM ais.vessel
		WHERE mmsi = $1
	`, mmsi).Scan(&v.Name, &v.IMO, &v.ShipType, &v.Flag)
	if errors.Is(err, pgx.ErrNoRows) {
		return VesselDetails{}, nil
	}
	return v, err
}
