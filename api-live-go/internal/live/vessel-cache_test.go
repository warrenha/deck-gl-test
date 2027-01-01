package live

import (
	"testing"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

func TestStaticPositionFallback(t *testing.T) {
	cache := newVesselCache()
	now := time.Now().UTC().Truncate(time.Millisecond)
	lat, lon := 51.0, 1.0
	static := ais.Event{MMSI: 232000001, Time: now, MsgType: ais.ShipStaticData, Lat: &lat}
	static.Message.Name = "TEST VESSEL"

	cache.applyEvent(static, lookups.Tables{})
	if _, ok := cache.takeBatch(now); ok {
		t.Fatal("static frame with missing longitude produced a position")
	}

	static.Time = now.Add(time.Second)
	static.Lon = &lon
	cache.applyEvent(static, lookups.Tables{})
	batch, ok := cache.takeBatch(static.Time)
	if !ok || len(batch.Positions) != 1 || !batch.Positions[0].FromStatic ||
		batch.Positions[0].Coordinates != [2]float64{lon, lat} {
		t.Fatalf("expected a fallback position, got %+v", batch.Positions)
	}

	report := static
	report.MsgType = ais.PositionReport
	report.Time = now
	reportLon := 1.1
	report.Lon = &reportLon
	cache.applyEvent(report, lookups.Tables{})
	batch, ok = cache.takeBatch(static.Time)
	if !ok || len(batch.Positions) != 1 || batch.Positions[0].FromStatic ||
		batch.Positions[0].Coordinates != [2]float64{reportLon, lat} {
		t.Fatalf("expected the position report to replace the fallback, got %+v", batch.Positions)
	}

	static.Time = static.Time.Add(time.Second)
	cache.applyEvent(static, lookups.Tables{})
	if _, ok := cache.takeBatch(static.Time); ok {
		t.Fatal("static frame replaced a position report")
	}
}
