package live

import (
	"context"
	"log"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

const (
	vesselLookupTTL   = 5 * time.Minute
	vesselLookupRetry = time.Minute
)

type vesselLookup func(context.Context, int) (lookups.VesselDetails, error)

type vesselLookupResult struct {
	mmsi    int
	details lookups.VesselDetails
	err     error
}

// Looks up vessels in the background so database delays do not hold up the live feed.
func runVesselLookups(ctx context.Context, lookup vesselLookup, requests <-chan int, results chan<- vesselLookupResult) {
	var lastError time.Time
	for ctx.Err() == nil {
		select {
		case <-ctx.Done():
			return
		case mmsi := <-requests:
			queryCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
			details, err := lookup(queryCtx, mmsi)
			cancel()
			if err != nil && ctx.Err() == nil && time.Since(lastError) >= vesselLookupRetry {
				log.Printf("Look up AIS vessel metadata: %v", err)
				lastError = time.Now()
			}
			select {
			case results <- vesselLookupResult{mmsi: mmsi, details: details, err: err}:
			case <-ctx.Done():
				return
			}
		}
	}
}

// Queues an MMSI once per cache interval while live static details are missing.
func (c *vesselCache) queueVesselLookup(mmsi int, now time.Time, requests chan<- int) {
	state, ok := c.vessels[mmsi]
	if !ok || !state.staticAt.IsZero() || now.Before(state.lookupAfter) {
		return
	}
	select {
	case requests <- mmsi:
		state.lookupAfter = now.Add(vesselLookupTTL)
		c.vessels[mmsi] = state
	default:
		// A later position report can retry when the queue has capacity.
	}
}

// Applies stored details only if a live static report has yet to arrive.
func (c *vesselCache) applyVesselLookup(result vesselLookupResult, now time.Time, types map[int]lookups.VesselType) {
	state, ok := c.vessels[result.mmsi]
	if !ok || !state.staticAt.IsZero() {
		return
	}
	if result.err != nil {
		state.lookupAfter = now.Add(vesselLookupRetry)
		c.vessels[result.mmsi] = state
		return
	}
	details := result.details
	if details == (lookups.VesselDetails{}) {
		return
	}
	if details.Name != nil {
		state.metadata.Name = details.Name
	}
	if details.IMO != nil {
		state.metadata.IMO = details.IMO
	}
	if details.Flag != nil {
		state.metadata.Flag = details.Flag
	}
	if details.ShipType != nil {
		state.setShipType(details.ShipType, types)
	}
	c.vessels[result.mmsi] = state
	c.markMetadataDirty(result.mmsi)
}
