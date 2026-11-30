CREATE EXTENSION IF NOT EXISTS postgis;

CREATE SCHEMA IF NOT EXISTS ais;

CREATE TABLE ais.vessel (
    mmsi integer PRIMARY KEY
        CHECK (mmsi BETWEEN 100000000 AND 999999999),

    imo integer
        CHECK (imo IS NULL OR imo BETWEEN 1 AND 9999999),

    name text,
    call_sign text,

    kind text
        CHECK (
            kind IS NULL OR
            kind IN ('vessel', 'aton', 'base', 'sar', 'gear')
        ),

    ais_class text
        CHECK (
            ais_class IS NULL OR
            ais_class IN ('A', 'B')
        ),

    ship_type smallint
        CHECK (
            ship_type IS NULL OR
            ship_type BETWEEN 0 AND 99
        ),

    flag char(2),

    length_metres numeric(7, 2),
    beam_metres numeric(7, 2),
    draught_metres numeric(5, 2),

    dimension_to_bow_metres numeric(7, 2),
    dimension_to_stern_metres numeric(7, 2),
    dimension_to_port_metres numeric(7, 2),
    dimension_to_starboard_metres numeric(7, 2),

    particulars jsonb,
    provenance jsonb,
    sources jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX vessel_imo_idx
    ON ais.vessel (imo)
    WHERE imo IS NOT NULL;

CREATE INDEX vessel_name_idx
    ON ais.vessel (lower(name))
    WHERE name IS NOT NULL;

CREATE TABLE ais.vessel_voyage (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    mmsi integer NOT NULL
        REFERENCES ais.vessel (mmsi),

    voyage_date date NOT NULL,

    destination text,

    -- AIS ETA does not include a year, so retain the original value.
    eta_raw text,
    eta_resolved timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (mmsi, voyage_date)
);

CREATE TABLE ais.position_report (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    voyage_id bigint NOT NULL
        REFERENCES ais.vessel_voyage (id)
        ON DELETE CASCADE,

    position geometry(Point, 4326) NOT NULL,

    speed_over_ground_knots numeric(6, 2),
    course_over_ground_degrees numeric(6, 2),
    true_heading_degrees smallint,
    navigational_status smallint,

    source text,
    station text,
    message_type text,

    observed_at timestamptz NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),

    raw_message jsonb,

    CHECK (
        course_over_ground_degrees IS NULL OR
        course_over_ground_degrees BETWEEN 0 AND 360
    ),

    CHECK (
        true_heading_degrees IS NULL OR
        true_heading_degrees BETWEEN 0 AND 359
    )
);

CREATE INDEX position_report_position_idx
    ON ais.position_report
    USING gist (position);

CREATE INDEX position_report_voyage_time_idx
    ON ais.position_report (voyage_id, observed_at);
