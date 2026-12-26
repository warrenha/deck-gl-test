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
)

func main() {
	sample := flag.Bool("sample", false, "serve synthetic AIS instead of connecting to Open Waters")
	flag.Parse()
	if err := run(*sample); err != nil {
		log.Fatal(err)
	}
}

func run(sample bool) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	source := streamSampleAIS
	location := "sample AIS"
	lookups := sampleVesselLookups
	if !sample {
		config, err := loadConfig()
		if err != nil {
			return err
		}
		loadCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
		lookups, err = loadVesselLookups(loadCtx, config.databaseURL)
		cancel()
		if err != nil {
			return err
		}
		log.Printf("Loaded %d flag codes and %d vessel types from PostgreSQL", len(lookups.countries), len(lookups.types))
		source = config.openWaters.stream
		location = config.openWaters.location
	}

	hub := newVesselHub(lookups)
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	go hub.run(ctx, ticker.C, source)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/live/ws", hub.serveWebSocket)
	server := &http.Server{
		Addr:              "127.0.0.1:8081",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}
	context.AfterFunc(ctx, func() { server.Close() })
	log.Printf("go-live-api ready for %s at ws://%s/api/live/ws", location, server.Addr)
	err := server.ListenAndServe()
	stop()
	<-hub.done
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
