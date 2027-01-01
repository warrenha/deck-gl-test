package live

import (
	"errors"
	"testing"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

func TestVesselLookupCache(t *testing.T) {
	cache := newVesselCache()
	requests := make(chan int, 2)
	now := time.Now().UTC().Truncate(time.Millisecond)
	lat, lon := 51.0, 1.0
	tables := lookups.Tables{Types: map[int]lookups.VesselType{70: {Group: "Cargo", Color: "#123456"}}}
	report := ais.Event{MMSI: 232000001, Time: now, MsgType: ais.PositionReport, Lat: &lat, Lon: &lon}
	cache.applyEvent(report, tables)
	cache.takeBatch(now)

	cache.queueVesselLookup(report.MMSI, now, requests)
	cache.queueVesselLookup(report.MMSI, now, requests)
	if len(requests) != 1 {
		t.Fatal("expected only one lookup request for repeated positions")
	}
	<-requests
	cache.applyVesselLookup(vesselLookupResult{mmsi: report.MMSI}, now, tables.Types)
	cache.queueVesselLookup(report.MMSI, now.Add(time.Minute), requests)
	if len(requests) != 0 {
		t.Fatal("expected a missing vessel to be cached")
	}

	retryAt := now.Add(vesselLookupTTL)
	cache.queueVesselLookup(report.MMSI, retryAt, requests)
	if len(requests) != 1 {
		t.Fatal("expected a new lookup when the cached miss expired")
	}
	<-requests
	cache.applyVesselLookup(vesselLookupResult{mmsi: report.MMSI, err: errors.New("unavailable")}, retryAt, tables.Types)
	cache.queueVesselLookup(report.MMSI, retryAt.Add(vesselLookupRetry), requests)
	if len(requests) != 1 {
		t.Fatal("expected a shorter retry interval after a database error")
	}
	<-requests

	name, shipType := "Stored vessel name", 70
	result := vesselLookupResult{mmsi: report.MMSI, details: lookups.VesselDetails{Name: &name, ShipType: &shipType}}
	cache.applyVesselLookup(result, retryAt.Add(vesselLookupRetry), tables.Types)
	batch, ok := cache.takeBatch(now.Add(vesselLookupTTL + vesselLookupRetry))
	vessel := batch.Vessels[report.MMSI]
	if !ok || vessel.Name == nil || *vessel.Name != name || vessel.Color != "#123456" ||
		len(batch.Positions) != 1 || !batch.Positions[0].ObservedAt.Equal(now) || len(cache.history) != 1 {
		t.Fatal("expected stored details with the original position and no extra history")
	}

	static := ais.Event{MMSI: report.MMSI, Time: retryAt, MsgType: ais.ShipStaticData}
	static.Message.Name = "Live vessel name"
	cache.applyEvent(static, tables)
	cache.applyVesselLookup(result, retryAt, tables.Types)
	batch, ok = cache.takeBatch(retryAt)
	vessel = batch.Vessels[report.MMSI]
	if !ok || vessel.Name == nil || *vessel.Name != static.Message.Name {
		t.Fatal("expected live details to take precedence over stored details")
	}
	cache.queueVesselLookup(report.MMSI, retryAt.Add(vesselLookupTTL), requests)
	if len(requests) != 0 {
		t.Fatal("expected lookups to stop after a live static report")
	}
}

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
	batch, ok = cache.takeBatch(static.Time)
	if !ok || len(batch.Positions) != 1 || batch.Positions[0].FromStatic ||
		batch.Positions[0].Coordinates != [2]float64{reportLon, lat} || len(cache.history) != 2 {
		t.Fatal("static metadata update changed or duplicated the reported position")
	}
}
