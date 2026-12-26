package main

func (l vesselLookups) flagFromMMSI(mmsi int) *string {
	mid := mmsi / 1_000_000
	switch {
	case mid == 111:
		// Search and rescue aircraft use 111MIDxxx.
		mid = (mmsi / 1_000) % 1_000
	case mmsi/10_000_000 == 99:
		// Aids to navigation use 99MIDxxxx.
		mid = (mmsi / 10_000) % 1_000
	}

	flag, ok := l.countries[mid]
	if !ok {
		return nil
	}
	return &flag
}
