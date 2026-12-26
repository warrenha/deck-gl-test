package main

import (
	"encoding/json"
	"strings"
	"time"
)

type aisEvent struct {
	Type    string    `json:"type"`
	MMSI    int       `json:"mmsi"`
	Time    time.Time `json:"time"`
	MsgType string    `json:"msg_type"`
	Lat     *float64  `json:"lat"`
	Lon     *float64  `json:"lon"`
	Message struct {
		Latitude    *float64 `json:"Latitude"`
		Longitude   *float64 `json:"Longitude"`
		Speed       *float64 `json:"Sog"`
		Course      *float64 `json:"Cog"`
		Name        string   `json:"Name"`
		Destination string   `json:"Destination"`
		ImoNumber   *int     `json:"ImoNumber"`
		ShipType    *int     `json:"Type"`
	} `json:"message"`
}

type liveVessel struct {
	MMSI                 int        `json:"mmsi"`
	IMO                  *int       `json:"imo"`
	Name                 *string    `json:"name"`
	Flag                 *string    `json:"flag"`
	ShipType             *int       `json:"shipType"`
	ShipTypeGroup        *string    `json:"shipTypeGroup"`
	ShipTypeDescription  *string    `json:"shipTypeDescription"`
	Destination          *string    `json:"destination"`
	Coordinates          [2]float64 `json:"coordinates"`
	SpeedOverGroundKnots *float64   `json:"speedOverGroundKnots"`
	CourseOverGround     *float64   `json:"courseOverGround"`
	ObservedAt           time.Time  `json:"observedAt"`
}

type vesselState struct {
	vessel   liveVessel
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
		if !event.Time.After(s.vessel.ObservedAt) {
			return false
		}
		s.vessel.Coordinates = [2]float64{*lon, *lat}
		s.vessel.SpeedOverGroundKnots = aisNumber(message.Speed, 102.3)
		s.vessel.CourseOverGround = aisNumber(message.Course, 360)
		s.vessel.ObservedAt = event.Time.UTC()
	case "ShipStaticData":
		if !event.Time.After(s.staticAt) {
			return false
		}
		// An unavailable IMO does not prevent the other static fields from updating.
		if message.ImoNumber != nil && *message.ImoNumber > 0 && *message.ImoNumber <= 9_999_999 {
			s.vessel.IMO = message.ImoNumber
		}
		if code := message.ShipType; code != nil && *code >= 0 && *code <= 99 {
			s.vessel.ShipType = code
			s.vessel.ShipTypeGroup = nil
			s.vessel.ShipTypeDescription = nil
			if kind, ok := types[*code]; ok {
				s.vessel.ShipTypeGroup = &kind.group
				s.vessel.ShipTypeDescription = &kind.description
			}
		}
		if name := strings.TrimSpace(message.Name); name != "" {
			s.vessel.Name = &name
		}
		if destination := strings.TrimSpace(message.Destination); destination != "" {
			s.vessel.Destination = &destination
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
