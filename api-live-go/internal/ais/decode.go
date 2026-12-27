package ais

import "encoding/json"

// Reads an Open Waters frame and accepts Class A position and static reports.
func Decode(frame []byte) (Event, bool) {
	var event Event
	if err := json.Unmarshal(frame, &event); err != nil {
		return event, false
	}
	if event.Type != "event" || event.MMSI < 100000000 || event.MMSI > 999999999 || event.Time.IsZero() {
		return event, false
	}
	return event, event.MsgType == PositionReport || event.MsgType == ShipStaticData
}
