package main

import (
	"context"
	"encoding/json"
	"maps"
	"slices"
	"time"
)

type liveClient struct {
	out chan []byte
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
			// Discard queued frames and vessel state for the ended session.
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
				state.metadata.MMSI = event.MMSI
				state.metadata.Flag = h.lookups.flagFromMMSI(event.MMSI)
				state.metadata.Color = defaultVesselColor
				state.voyage.MMSI = event.MMSI
			}
			if state.apply(event, h.lookups.types) {
				vessels[event.MMSI] = state
				if event.MsgType == "PositionReport" {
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
	if len(dirty) == 0 {
		return
	}
	batch := liveBatch{
		Vessels:   make(map[int]vesselStatic, len(dirty)),
		Voyages:   make(map[int]vesselVoyage, len(dirty)),
		Positions: make([]vesselPosition, 0, len(dirty)),
	}
	for _, id := range slices.Sorted(maps.Keys(dirty)) {
		state := vessels[id]
		batch.Vessels[id] = state.metadata
		batch.Voyages[id] = state.voyage
		batch.Positions = append(batch.Positions, state.position)
	}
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
