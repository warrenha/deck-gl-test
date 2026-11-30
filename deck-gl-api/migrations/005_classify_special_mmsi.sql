UPDATE ais.vessel
SET kind = 'sar',
    ais_class = NULL,
    updated_at = now()
WHERE mmsi BETWEEN 111000000 AND 111999999;

UPDATE ais.vessel
SET kind = 'aton',
    ais_class = NULL,
    updated_at = now()
WHERE mmsi BETWEEN 990000000 AND 999999999;
