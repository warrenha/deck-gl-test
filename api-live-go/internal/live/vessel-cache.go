package live

import (
	"maps"
	"math"
	"slices"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

// Holds the latest vessel state and the MMSIs with positions ready to send.
type vesselCache struct {
	vessels map[int]vesselState
	dirty   map[int]struct{}
}

func newVesselCache() *vesselCache {
	return &vesselCache{
		vessels: make(map[int]vesselState),
		dirty:   make(map[int]struct{}),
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
	if !state.apply(event, tables.Types) {
		return
	}
	c.vessels[mmsi] = state
	if event.MsgType == ais.PositionReport {
		c.dirty[mmsi] = struct{}{}
	}
}

// Builds a batch from pending positions and clears the pending set.
func (c *vesselCache) takeBatch() (Batch, bool) {
	const coordinateScale = 1e6
	if len(c.dirty) == 0 {
		return Batch{}, false
	}
	batch := Batch{
		Vessels:   make(map[int]VesselStatic, len(c.dirty)),
		Voyages:   make(map[int]VesselVoyage, len(c.dirty)),
		Positions: make([]VesselPosition, 0, len(c.dirty)),
	}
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
	}
	clear(c.dirty)
	return batch, true
}

// Clears vessel state and pending positions when the live session ends.
func (c *vesselCache) reset() {
	clear(c.vessels)
	clear(c.dirty)
}
