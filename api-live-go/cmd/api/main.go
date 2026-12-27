package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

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
	tables, err := loadLookupTables(ctx, config.databaseURL)
	if err != nil {
		return err
	}

	hub := live.NewHub(tables)
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	go hub.Run(ctx, ticker.C, config.openWaters.stream)

	mux := http.NewServeMux()
	mux.Handle("GET /api/live/ws", hub)
	server := &http.Server{
		Addr:              "127.0.0.1:8081",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	context.AfterFunc(ctx, func() { server.Close() })
	log.Printf("go-live-api ready for %s at ws://%s/api/live/ws", config.openWaters.location, server.Addr)
	err = server.ListenAndServe()
	stop()
	<-hub.Done()
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}

func loadLookupTables(
	ctx context.Context,
	databaseURL string,
) (lookups.Tables, error) {
	loadCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	tables, err := lookups.LoadFromPostgres(loadCtx, databaseURL)
	if err != nil {
		return lookups.Tables{}, err
	}
	log.Printf("Loaded %d flag codes and %d vessel types from PostgreSQL", len(tables.Countries), len(tables.Types))
	return tables, nil
}
