package lookups

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

// Loads the reference tables from PostgreSQL and closes the connection.
func LoadFromPostgres(ctx context.Context, databaseURL string) (Tables, error) {
	// An empty DATABASE_URL lets pgx read PGHOST, PGUSER, and the other PG variables.
	config, err := pgx.ParseConfig(databaseURL)
	if err != nil {
		return Tables{}, errors.New("invalid PostgreSQL connection settings")
	}
	config.RuntimeParams["default_transaction_read_only"] = "on"
	conn, err := pgx.ConnectConfig(ctx, config)
	if err != nil {
		return Tables{}, fmt.Errorf("connect to PostgreSQL for vessel lookups (check DATABASE_URL or PG settings): %w", err)
	}
	// The service only needs a connection while it loads the lookup tables.
	defer conn.Close(ctx)
	return queryVesselLookups(ctx, conn)
}

func queryVesselLookups(
	ctx context.Context,
	conn *pgx.Conn,
) (Tables, error) {
	countries, err := queryCountries(ctx, conn)
	if err != nil {
		return Tables{}, fmt.Errorf("load ais.mid_country: %w", err)
	}
	types, err := queryVesselTypes(ctx, conn)
	if err != nil {
		return Tables{}, fmt.Errorf("load vessel types and colors: %w", err)
	}
	return Tables{Countries: countries, Types: types}, nil
}

func queryCountries(
	ctx context.Context,
	conn *pgx.Conn,
) (map[int]string, error) {
	rows, err := conn.Query(ctx, `SELECT mid, country_code FROM ais.mid_country`)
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
	conn *pgx.Conn,
) (map[int]VesselType, error) {
	rows, err := conn.Query(ctx, `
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
