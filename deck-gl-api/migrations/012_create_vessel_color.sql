CREATE TABLE ais.vessel_color (
    group_name text PRIMARY KEY,
    color text NOT NULL
        CHECK (color ~ '^#[0-9A-Fa-f]{6}$')
);

INSERT INTO ais.vessel_color (group_name, color)
VALUES
    ('Aids to navigation', '#EC4899'),
    ('Cargo', '#2563EB'),
    ('Fishing', '#16A34A'),
    ('Government', '#475569'),
    ('High-speed craft', '#8B5CF6'),
    ('Local assignment', '#A3A3A3'),
    ('Military', '#374151'),
    ('Not available', '#808080'),
    ('Other', '#737373'),
    ('Passenger', '#7C3AED'),
    ('Pilot', '#EAB308'),
    ('Public safety', '#E11D48'),
    ('Recreational', '#06B6D4'),
    ('Special purpose', '#64748B'),
    ('Support vessel', '#0D9488'),
    ('Tanker', '#DC2626'),
    ('Towing', '#D97706'),
    ('Wing-in-ground', '#A855F7'),
    ('Work vessel', '#F97316');
