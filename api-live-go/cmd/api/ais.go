package main

import (
	"encoding/json"
	"strings"
	"time"
)

const defaultVesselColor = "#808080"

type vesselState struct {
	metadata vesselStatic
	voyage   vesselVoyage
	position vesselPosition
	staticAt time.Time
}

func decodeAIS(frame []byte) (aisEvent, bool) {
	var event aisEvent
	if err := json.Unmarshal(frame, &event); err != nil {
		return event, false
	}
	if event.Type != "event" || event.MMSI < 100000000 || event.MMSI > 999999999 || event.Time.IsZero() {
		return event, false
	}
	return event, event.MsgType == "PositionReport" || event.MsgType == "ShipStaticData"
}

func (s *vesselState) apply(event aisEvent, types map[int]vesselType) bool {
	message := event.Message
	switch event.MsgType {
	case "PositionReport":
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
	case "ShipStaticData":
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
			metadata.Color = defaultVesselColor
			if kind, ok := types[*code]; ok {
				metadata.ShipTypeGroup = &kind.group
				metadata.ShipTypeDescription = &kind.description
				metadata.Color = kind.color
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
