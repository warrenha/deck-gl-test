package main

import (
	"context"
	"fmt"
	"time"
)

// Only the codes in the sample reports are needed when running without PostgreSQL.
var sampleVesselLookups = vesselLookups{
	countries: map[int]string{563: "SG"},
	types: map[int]vesselType{
		52: {group: "Towing & pilot", description: "Tugs", color: "#EAB308"},
		70: {group: "Cargo", description: "Cargo ships, all ships of this type", color: "#2563EB"},
	},
}

// These synthetic reports use the Open Waters field names and arrive faster than the browser batches.
var sampleAIS = []string{
	`{"type":"event","time":%q,"mmsi":563000001,"msg_type":"PositionReport","lat":1.24,"lon":103.85,"message":{"Sog":8.2,"Cog":75}}`,
	`{"type":"event","time":%q,"mmsi":563000002,"msg_type":"PositionReport","lat":1.26,"lon":103.87,"message":{"Sog":0,"Cog":360}}`,
	`{"type":"event","time":%q,"mmsi":563000001,"msg_type":"PositionReport","lat":1.2403,"lon":103.851,"message":{"Sog":8.4,"Cog":75}}`,
	`{"type":"event","time":%q,"mmsi":563000003,"msg_type":"StandardClassBPositionReport","lat":1.23,"lon":103.86,"message":{"Sog":3}}`,
	`{"type":"event","time":%q,"mmsi":563000001,"msg_type":"ShipStaticData","message":{"ImoNumber":1234567,"Type":70,"Name":"Sample Trader","Destination":"Singapore"}}`,
	`{"type":"event","time":%q,"mmsi":563000002,"msg_type":"ShipStaticData","message":{"ImoNumber":0,"Type":52,"Name":"Sample Tug"}}`,
	`{"type":"event","time":%q,"mmsi":563000001,"msg_type":"PositionReport","lat":1.2406,"lon":103.852,"message":{"Sog":8.6,"Cog":75}}`,
}

func streamSampleAIS(ctx context.Context, events chan<- []byte) {
	ticker := time.NewTicker(250 * time.Millisecond)
	defer ticker.Stop()
	index := 0
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			frame := fmt.Sprintf(sampleAIS[index], now.UTC().Format(time.RFC3339Nano))
			select {
			case events <- []byte(frame):
				index = (index + 1) % len(sampleAIS)
			case <-ctx.Done():
				return
			}
		}
	}
}
