package lookups

const DefaultVesselColor = "#808080"

// Vessel metadata stored by the AIS collector.
type VesselDetails struct {
	Name     *string
	IMO      *int
	ShipType *int
	Flag     *string
}

// The classification and color for an AIS ship type code.
type VesselType struct {
	Group       string
	Description string
	Color       string
}

// Lookup tables loaded before the hub starts.
type Tables struct {
	Countries map[int]string
	Types     map[int]VesselType
}

// Returns the flag country code inferred from the MMSI, if available.
func (t Tables) FlagFromMMSI(mmsi int) *string {
	mid := mmsi / 1_000_000
	switch {
	case mid == 111:
		// Search and rescue aircraft use 111MIDxxx.
		mid = (mmsi / 1_000) % 1_000
	case mmsi/10_000_000 == 99:
		// Aids to navigation use 99MIDxxxx.
		mid = (mmsi / 10_000) % 1_000
	}

	flag, ok := t.Countries[mid]
	if !ok {
		return nil
	}
	return &flag
}
