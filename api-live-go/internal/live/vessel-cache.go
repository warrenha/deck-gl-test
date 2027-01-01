package live

import (
	"maps"
	"math"
	"slices"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

// Holds vessel state, pending positions, and recent completed batches.
type vesselCache struct {
	vessels map[int]vesselState
	dirty   map[int]bool // True when the position also needs saving to history.
	history []positionBatch
}

func newVesselCache() *vesselCache {
	return &vesselCache{
		vessels: make(map[int]vesselState),
		dirty:   make(map[int]bool),
	}
}

// Updates the vessel position cache from an individual AIS vessel event.
func (c *vesselCache) applyEvent(
	event ais.Event,
	tables lookups.Tables,
) {
	mmsi := event.MMSI
	state, exists := c.vessels[mmsi]
	if !exists {
		state.metadata.MMSI = mmsi
		state.metadata.Flag = tables.FlagFromMMSI(mmsi)
		state.metadata.Color = lookups.DefaultVesselColor
		state.voyage.MMSI = mmsi
	}
	previousPosition := state.position
	if !state.apply(event, tables.Types) {
		return
	}
	c.vessels[mmsi] = state
	if state.position != previousPosition {
		c.dirty[mmsi] = true
	} else if event.MsgType == ais.ShipStaticData && !state.position.ObservedAt.IsZero() {
		c.markMetadataDirty(mmsi)
	}
}

// Schedules metadata for broadcast alongside its last known position.
func (c *vesselCache) markMetadataDirty(mmsi int) {
	if _, pending := c.dirty[mmsi]; !pending {
		c.dirty[mmsi] = false
	}
}

// Builds a batch and saves new positions for future viewers.
func (c *vesselCache) takeBatch(now time.Time) (Batch, bool) {
	const coordinateScale = 1e6
	if len(c.dirty) == 0 {
		return Batch{}, false
	}
	batch := Batch{
		Vessels:   make(map[int]VesselStatic, len(c.dirty)),
		Voyages:   make(map[int]VesselVoyage, len(c.dirty)),
		Positions: make([]VesselPosition, 0, len(c.dirty)),
	}
	var history []VesselPosition
	for _, mmsi := range slices.Sorted(maps.Keys(c.dirty)) {
		state := c.vessels[mmsi]
		batch.Vessels[mmsi] = state.metadata
		batch.Voyages[mmsi] = state.voyage
		position := state.position
		for i, coordinate := range position.Coordinates {
			position.Coordinates[i] = math.Round(coordinate*coordinateScale) / coordinateScale
		}
		position.ObservedAt = position.ObservedAt.Truncate(time.Millisecond)
		batch.Positions = append(batch.Positions, position)
		if c.dirty[mmsi] {
			history = append(history, position)
		}
	}
	clear(c.dirty)
	if len(history) > 0 {
		c.history = append(c.history, positionBatch{at: now, positions: history})
	}
	return batch, true
}
