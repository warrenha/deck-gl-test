package live

import "time"

// Vessel details from static AIS reports and database lookups.
type VesselStatic struct {
	MMSI                int     `json:"mmsi"`
	IMO                 *int    `json:"imo"`
	Name                *string `json:"name"`
	Flag                *string `json:"flag"`
	ShipType            *int    `json:"shipType"`
	ShipTypeGroup       *string `json:"shipTypeGroup"`
	ShipTypeDescription *string `json:"shipTypeDescription"`
	Color               string  `json:"color"`
}

// The latest destination reported by a vessel.
type VesselVoyage struct {
	MMSI        int     `json:"mmsi"`
	Destination *string `json:"destination"`
}

// A timestamped position report with its vessel's MMSI.
type VesselPosition struct {
	MMSI                 int        `json:"mmsi"`
	Coordinates          [2]float64 `json:"coordinates"`
	SpeedOverGroundKnots *float64   `json:"speedOverGroundKnots"`
	CourseOverGround     *float64   `json:"courseOverGround"`
	ObservedAt           time.Time  `json:"observedAt"`
	FromStatic           bool       `json:"fromStatic,omitempty"`
}

// Positions and their vessel and voyage details in one WebSocket message.
type Batch struct {
	Type      string               `json:"type,omitempty"`
	Vessels   map[int]VesselStatic `json:"vessels"`
	Voyages   map[int]VesselVoyage `json:"voyages"`
	Positions []VesselPosition     `json:"positions"`
}
