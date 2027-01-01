package live

import (
	"context"
	"encoding/json"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

type liveClient struct {
	history chan Batch
	out     chan []byte
}

// Shares one AIS source and its position batches across connected clients.
type Hub struct {
	lookups         lookups.Tables
	lookupVessel    vesselLookup
	historyDuration time.Duration
	join            chan *liveClient
	leave           chan *liveClient
	done            chan struct{}
}

func NewHub(tables lookups.Tables, historyDuration time.Duration, lookupVessel vesselLookup) *Hub {
	return &Hub{
		lookups:         tables,
		lookupVessel:    lookupVessel,
		historyDuration: historyDuration,
		join:            make(chan *liveClient),
		leave:           make(chan *liveClient),
		done:            make(chan struct{}),
	}
}

// Returns a channel that closes after the hub and its source stop.
func (h *Hub) Done() <-chan struct{} {
	return h.done
}

// Runs one AIS source for the lifetime of the hub and batches reports on each tick.
func (h *Hub) Run(
	ctx context.Context,
	ticks <-chan time.Time,
	source func(context.Context, chan<- []byte),
) {
	defer close(h.done)

	// This goroutine owns the vessel state and the set of connected clients.
	clients := make(map[*liveClient]struct{})
	cache := newVesselCache()
	events := make(chan []byte, 32)
	requests := make(chan int, 32)
	results := make(chan vesselLookupResult)
	lookupDone := make(chan struct{})
	go func() {
		defer close(lookupDone)
		runVesselLookups(ctx, h.lookupVessel, requests, results)
	}()
	sourceDone := make(chan struct{})
	go func() {
		defer close(sourceDone)
		source(ctx, events)
	}()
	defer func() {
		for client := range clients {
			close(client.out)
		}
		<-sourceDone
		<-lookupDone
	}()

	for {
		select {
		case <-ctx.Done():
			return
		case client := <-h.join:
			// Pending positions will arrive in the next live batch.
			client.history <- cache.historyBatch(time.Now().Add(-h.historyDuration))
			clients[client] = struct{}{}
		case client := <-h.leave:
			if _, exists := clients[client]; exists {
				delete(clients, client)
				close(client.out)
			}
		case frame := <-events:
			event, ok := ais.Decode(frame)
			if ok {
				cache.applyEvent(event, h.lookups)
				if event.MsgType == ais.PositionReport {
					cache.queueVesselLookup(event.MMSI, time.Now(), requests)
				}
			}
		case result := <-results:
			cache.applyVesselLookup(result, time.Now(), h.lookups.Types)
		case <-ticks:
			now := time.Now()
			cache.prune(now.Add(-h.historyDuration))
			if batch, ok := cache.takeBatch(now); ok && len(clients) > 0 {
				broadcast(clients, batch)
			}
		}
	}
}

func broadcast(clients map[*liveClient]struct{}, batch Batch) {
	// The batch consists of JSON primitives and validated timestamps.
	payload, _ := json.Marshal(batch)

	for client := range clients {
		select {
		case client.out <- payload:
		default:
			// A slow client can reconnect and resume receiving live reports.
			delete(clients, client)
			close(client.out)
		}
	}
}
