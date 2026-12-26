package main

import (
	"log"
	"net/http"
	"time"
)

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}

func run() error {
	pool, err := openDatabase()
	if err != nil {
		return err
	}
	defer pool.Close()

	server := &http.Server{
		Addr:              ":8080",
		Handler:           routes(pool),
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      15 * time.Second,
	}
	log.Printf("go-api listening on %s", server.Addr)
	return server.ListenAndServe()
}
