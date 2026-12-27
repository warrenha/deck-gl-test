package main

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
)

type vesselType struct {
	group       string
	description string
	color       string
}

type vesselLookups struct {
	countries map[int]string
	types     map[int]vesselType
}

func loadVesselLookups(ctx context.Context, databaseURL string) (vesselLookups, error) {
	// An empty DATABASE_URL lets pgx read PGHOST, PGUSER, and the other PG variables.
	config, err := pgx.ParseConfig(databaseURL)
	if err != nil {
		return vesselLookups{}, errors.New("invalid PostgreSQL connection settings")
	}
	config.RuntimeParams["default_transaction_read_only"] = "on"
	conn, err := pgx.ConnectConfig(ctx, config)
	if err != nil {
		return vesselLookups{}, fmt.Errorf("connect to PostgreSQL for vessel lookups (check DATABASE_URL or PG settings): %w", err)
	}
	// The service only needs a connection while it loads the lookup tables.
	defer conn.Close(ctx)
	return queryVesselLookups(ctx, conn)
}

func queryVesselLookups(ctx context.Context, conn *pgx.Conn) (vesselLookups, error) {
	lookups := vesselLookups{countries: make(map[int]string), types: make(map[int]vesselType)}
	rows, err := conn.Query(ctx, `SELECT mid, country_code FROM ais.mid_country`)
	if err != nil {
		return vesselLookups{}, fmt.Errorf("load ais.mid_country: %w", err)
	}
	var mid int
	var country string
	_, err = pgx.ForEachRow(rows, []any{&mid, &country}, func() error {
		lookups.countries[mid] = country
		return nil
	})
	if err != nil {
		return vesselLookups{}, fmt.Errorf("load ais.mid_country: %w", err)
	}

	rows, err = conn.Query(ctx, `
		SELECT t.code, t.group_name, t.description, COALESCE(c.color, $1)
		FROM ais.vessel_type AS t
		LEFT JOIN ais.vessel_color AS c ON c.group_name = t.group_name
	`, defaultVesselColor)
	if err != nil {
		return vesselLookups{}, fmt.Errorf("load vessel types and colors: %w", err)
	}
	var code int
	var kind vesselType
	_, err = pgx.ForEachRow(rows, []any{&code, &kind.group, &kind.description, &kind.color}, func() error {
		lookups.types[code] = kind
		return nil
	})
	if err != nil {
		return vesselLookups{}, fmt.Errorf("load vessel types and colors: %w", err)
	}
	return lookups, nil
}
