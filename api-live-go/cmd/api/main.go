package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/live"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

func main() {
	flag.Parse()
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	config, err := loadConfig()
	if err != nil {
		return err
	}
	pool, err := lookups.OpenPostgres(ctx, config.databaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()
	tables, err := loadLookupTables(ctx, pool)
	if err != nil {
		return err
	}

	hub := live.NewHub(tables, config.historyDuration, func(ctx context.Context, mmsi int) (lookups.VesselDetails, error) {
		return lookups.QueryVessel(ctx, pool, mmsi)
	})
	mux := http.NewServeMux()
	mux.Handle("GET /api/live/ws", hub)
	server := &http.Server{
		Addr:              "127.0.0.1:8081",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	listener, err := net.Listen("tcp", server.Addr)
	if err != nil {
		return err
	}
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	go hub.Run(ctx, ticker.C, config.openWaters.stream)

	context.AfterFunc(ctx, func() { server.Close() })
	log.Printf("go-live-api ready for %s at ws://%s/api/live/ws with %s of history",
		config.openWaters.location, listener.Addr(), config.historyDuration)
	err = server.Serve(listener)
	stop()
	<-hub.Done()
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

func loadLookupTables(
	ctx context.Context,
	pool *pgxpool.Pool,
) (lookups.Tables, error) {
	loadCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	tables, err := lookups.LoadFromPostgres(loadCtx, pool)
	if err != nil {
		return lookups.Tables{}, err
	}
	log.Printf("Loaded %d flag codes and %d vessel types from PostgreSQL", len(tables.Countries), len(tables.Types))
	return tables, nil
}
