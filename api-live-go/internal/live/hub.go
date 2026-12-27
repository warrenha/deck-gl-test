package live

import (
	"context"
	"encoding/json"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

type liveClient struct {
	out chan []byte
}

// Shares one AIS source and its position batches across connected clients.
type Hub struct {
	lookups lookups.Tables
	join    chan *liveClient
	leave   chan *liveClient
	done    chan struct{}
}

func NewHub(tables lookups.Tables) *Hub {
	return &Hub{
		lookups: tables,
		join:    make(chan *liveClient),
		leave:   make(chan *liveClient),
		done:    make(chan struct{}),
	}
}

// Returns a channel that closes after the hub and its source stop.
func (h *Hub) Done() <-chan struct{} {
	return h.done
}

// Starts the source while clients are connected and publishes a batch on each tick.
func (h *Hub) Run(
	ctx context.Context,
	ticks <-chan time.Time,
	source func(context.Context, chan<- []byte),
) {
	defer close(h.done)

	// This goroutine owns the vessel state and the set of connected clients.
	clients := make(map[*liveClient]struct{})
	cache := newVesselCache()
	var events chan []byte
	var stopSource context.CancelFunc
	var sourceDone chan struct{}

	for {
		if len(clients) > 0 && sourceDone == nil && ctx.Err() == nil {
			sourceCtx, cancel := context.WithCancel(ctx)
			stopSource = cancel
			events = make(chan []byte, 32)
			sourceDone = make(chan struct{})
			go func(events chan<- []byte, done chan struct{}) {
				defer close(done)
				source(sourceCtx, events)
			}(events, sourceDone)
		}
		if len(clients) == 0 && stopSource != nil {
			stopSource()
			stopSource = nil
			// Discard queued frames and vessel state for the ended session.
			events = nil
			cache.reset()
		}

		select {
		case <-ctx.Done():
			for client := range clients {
				close(client.out)
			}
			if sourceDone != nil {
				<-sourceDone
			}
			return
		case <-sourceDone:
			// Wait for the old socket to close before starting a new one.
			sourceDone = nil
		case client := <-h.join:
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
			}
		case <-ticks:
			if batch, ok := cache.takeBatch(); ok {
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
