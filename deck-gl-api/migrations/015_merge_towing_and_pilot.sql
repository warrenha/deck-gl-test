INSERT INTO ais.vessel_color (group_name, color)
VALUES ('Towing & pilot', '#EAB308')
ON CONFLICT (group_name) DO UPDATE
SET color = excluded.color;

UPDATE ais.vessel_type
SET group_name = 'Towing & pilot'
WHERE group_name IN ('Towing', 'Pilot');

DELETE FROM ais.vessel_color
WHERE group_name IN ('Towing', 'Pilot');
