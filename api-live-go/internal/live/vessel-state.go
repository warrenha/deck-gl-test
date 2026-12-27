package live

import (
	"strings"
	"time"

	"github.com/warrenha/deck-gl-test/api-live-go/internal/ais"
	"github.com/warrenha/deck-gl-test/api-live-go/internal/lookups"
)

type vesselState struct {
	metadata VesselStatic
	voyage   VesselVoyage
	position VesselPosition
	staticAt time.Time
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
		if lat == nil || lon == nil || *lat < -90 || *lat > 90 || *lon < -180 || *lon > 180 {
			return false
		}
		if !event.Time.After(position.ObservedAt) {
			return false
		}
		position.MMSI = event.MMSI
		position.Coordinates = [2]float64{*lon, *lat}
		position.SpeedOverGroundKnots = aisNumber(message.Speed, 102.3)
		position.CourseOverGround = aisNumber(message.Course, 360)
		position.ObservedAt = event.Time.UTC()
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
			metadata.ShipType = code
			metadata.ShipTypeGroup = nil
			metadata.ShipTypeDescription = nil
			metadata.Color = lookups.DefaultVesselColor
			if kind, ok := types[*code]; ok {
				metadata.ShipTypeGroup = &kind.Group
				metadata.ShipTypeDescription = &kind.Description
				metadata.Color = kind.Color
			}
		}
		if name := strings.TrimSpace(message.Name); name != "" {
			metadata.Name = &name
		}
		if destination := strings.TrimSpace(message.Destination); destination != "" {
			s.voyage.Destination = &destination
		}
		s.staticAt = event.Time
	}
	return true
}

func aisNumber(value *float64, limit float64) *float64 {
	if value == nil || *value < 0 || *value >= limit {
		return nil
	}
	return value
}
