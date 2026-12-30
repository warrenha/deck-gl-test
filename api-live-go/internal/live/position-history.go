package live

import "time"

// Retains the positions from one broadcast tick.
type positionBatch struct {
	at        time.Time
	positions []VesselPosition
}

// Drops expired history and vessel state that has no recent reports.
func (c *vesselCache) prune(cutoff time.Time) {
	first := 0
	for first < len(c.history) && c.history[first].at.Before(cutoff) {
		first++
	}
	clear(c.history[:first])
	c.history = c.history[first:]

	for mmsi, state := range c.vessels {
		if state.position.ObservedAt.Before(cutoff) {
			delete(c.dirty, mmsi)
			if state.staticAt.Before(cutoff) {
				delete(c.vessels, mmsi)
			}
		}
	}
}

// Copies completed position batches with the latest metadata for each vessel.
func (c *vesselCache) historyBatch(cutoff time.Time) Batch {
	batch := Batch{
		Type:      "history",
		Vessels:   make(map[int]VesselStatic),
		Voyages:   make(map[int]VesselVoyage),
		Positions: []VesselPosition{},
	}
	for _, saved := range c.history {
		if saved.at.Before(cutoff) {
			continue
		}
		for _, position := range saved.positions {
			if position.ObservedAt.Before(cutoff) {
				continue
			}
			if _, exists := batch.Vessels[position.MMSI]; !exists {
				state := c.vessels[position.MMSI]
				batch.Vessels[position.MMSI] = state.metadata
				batch.Voyages[position.MMSI] = state.voyage
			}
			batch.Positions = append(batch.Positions, position)
		}
	}
	return batch
}
