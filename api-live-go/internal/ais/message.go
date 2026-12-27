package ais

import "time"

const (
	PositionReport = "PositionReport"
	ShipStaticData = "ShipStaticData"
)

// Asks Open Waters for reports within the configured bounding box.
type Subscription struct {
	Type string       `json:"type"`
	BBox [][4]float64 `json:"bbox"`
}

// Identifies incoming frames and carries welcome or error details.
type FrameHeader struct {
	Type  string `json:"type"` // "welcome" | "error" | "event"
	Role  string `json:"role"` // "anonymous"
	Error string `json:"error"`
}

// Contains the position or static vessel data from an AIS report.
type Event struct {
	Type    string    `json:"type"`
	MMSI    int       `json:"mmsi"`
	Time    time.Time `json:"time"`
	MsgType string    `json:"msg_type"` // PositionReport | ShipStaticData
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
