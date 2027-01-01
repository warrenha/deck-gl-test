package live

import (
	"strings"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

type vesselState struct {
	metadata    VesselStatic
	voyage      VesselVoyage
	position    VesselPosition
	staticAt    time.Time
	lookupAfter time.Time
}

func (s *vesselState) apply(
	event ais.Event,
	types map[int]lookups.VesselType,
) bool {
	message := event.Message
	switch event.MsgType {
	case ais.PositionReport:
		position := &s.position
		lat, lon := event.Lat, event.Lon
		if lat == nil {
			lat = message.Latitude
		}
		if lon == nil {
			lon = message.Longitude
		}
		coordinates, valid := aisCoordinates(lat, lon)
		if !valid {
			return false
		}
		if !position.FromStatic && !event.Time.After(position.ObservedAt) {
			return false
		}
		*position = VesselPosition{
			MMSI:                 event.MMSI,
			Coordinates:          coordinates,
			SpeedOverGroundKnots: aisNumber(message.Speed, 102.3),
			CourseOverGround:     aisNumber(message.Course, 360),
			ObservedAt:           event.Time.UTC(),
		}
	case ais.ShipStaticData:
		if !event.Time.After(s.staticAt) {
			return false
		}
		metadata := &s.metadata
		// An unavailable IMO does not prevent the other static fields from updating.
		if message.ImoNumber != nil && *message.ImoNumber > 0 && *message.ImoNumber <= 9_999_999 {
			metadata.IMO = message.ImoNumber
		}
		if code := message.ShipType; code != nil && *code >= 0 && *code <= 99 {
			s.setShipType(code, types)
		}
		if name := strings.TrimSpace(message.Name); name != "" {
			metadata.Name = &name
		}
		if destination := strings.TrimSpace(message.Destination); destination != "" {
			s.voyage.Destination = &destination
		}
		s.staticAt = event.Time
		if s.position.ObservedAt.IsZero() || s.position.FromStatic {
			if coordinates, valid := aisCoordinates(event.Lat, event.Lon); valid {
				s.position = VesselPosition{
					MMSI:        event.MMSI,
					Coordinates: coordinates,
					ObservedAt:  event.Time.UTC(),
					FromStatic:  true,
				}
			}
		}
	}
	return true
}

func (s *vesselState) setShipType(code *int, types map[int]lookups.VesselType) {
	s.metadata.ShipType = code
	s.metadata.ShipTypeGroup = nil
	s.metadata.ShipTypeDescription = nil
	s.metadata.Color = lookups.DefaultVesselColor
	if kind, ok := types[*code]; ok {
		s.metadata.ShipTypeGroup = &kind.Group
		s.metadata.ShipTypeDescription = &kind.Description
		s.metadata.Color = kind.Color
	}
}

func aisCoordinates(lat, lon *float64) ([2]float64, bool) {
	if lat == nil || lon == nil || *lat < -90 || *lat > 90 || *lon < -180 || *lon > 180 {
		return [2]float64{}, false
	}
	return [2]float64{*lon, *lat}, true
}

func aisNumber(value *float64, limit float64) *float64 {
	if value == nil || *value < 0 || *value >= limit {
		return nil
	}
	return value
}
