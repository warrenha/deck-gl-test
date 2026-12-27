package main

import (
	"context"
	"encoding/json"
	"iter"
	"maps"
	"slices"
	"time"
)

type liveBatch struct {
	Type    string       `json:"type"`
	Vessels []liveVessel `json:"vessels"`
}

type liveClient struct {
	out           chan []byte
	needsSnapshot bool
}

type vesselHub struct {
	lookups vesselLookups
	join    chan *liveClient
	leave   chan *liveClient
	done    chan struct{}
}

func newVesselHub(lookups vesselLookups) *vesselHub {
	return &vesselHub{
		lookups: lookups,
		join:    make(chan *liveClient),
		leave:   make(chan *liveClient),
		done:    make(chan struct{}),
	}
}

func (h *vesselHub) run(ctx context.Context, ticks <-chan time.Time, source func(context.Context, chan<- []byte)) {
	defer close(h.done)

	// This goroutine owns the vessel state and the set of connected clients.
	clients := make(map[*liveClient]struct{})
	vessels := make(map[int]vesselState)
	dirty := make(map[int]struct{})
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
			// A new viewer gets its own snapshot. Discard the old session's queued frames.
			events = nil
			clear(vessels)
			clear(dirty)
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
			event, ok := decodeAIS(frame)
			if !ok {
				continue
			}
			state, exists := vessels[event.MMSI]
			if !exists {
				state.vessel.MMSI = event.MMSI
				state.vessel.Metadata.Flag = h.lookups.flagFromMMSI(event.MMSI)
				state.vessel.Metadata.Color = defaultVesselColor
			}
			if state.apply(event, h.lookups.types) {
				vessels[event.MMSI] = state
				if !state.vessel.Position.ObservedAt.IsZero() {
					dirty[event.MMSI] = struct{}{}
				}
			}
		case <-ticks:
			broadcast(clients, vessels, dirty)
			clear(dirty)
		}
	}
}

func broadcast(clients map[*liveClient]struct{}, vessels map[int]vesselState, dirty map[int]struct{}) {
	var snapshot, update []byte
	for client := range clients {
		var payload []byte
		switch {
		case client.needsSnapshot:
			if snapshot == nil {
				snapshot = encodeBatch("snapshot", vessels, maps.Keys(vessels))
			}
			payload = snapshot
		case len(dirty) > 0:
			if update == nil {
				update = encodeBatch("update", vessels, maps.Keys(dirty))
			}
			payload = update
		default:
			continue
		}

		select {
		case client.out <- payload:
			client.needsSnapshot = false
		default:
			// A reconnect gives a slow client a fresh snapshot.
			delete(clients, client)
			close(client.out)
		}
	}
}

func encodeBatch(kind string, vessels map[int]vesselState, ids iter.Seq[int]) []byte {
	batch := liveBatch{Type: kind, Vessels: []liveVessel{}}
	for _, id := range slices.Sorted(ids) {
		v := vessels[id].vessel
		if !v.Position.ObservedAt.IsZero() {
			batch.Vessels = append(batch.Vessels, v)
		}
	}
	// The batch consists of JSON primitives and validated timestamps.
	payload, _ := json.Marshal(batch)
	return payload
}
