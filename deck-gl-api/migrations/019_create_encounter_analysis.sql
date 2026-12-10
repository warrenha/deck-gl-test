CREATE SCHEMA IF NOT EXISTS analysis;

CREATE TABLE analysis.encounter_analysis_run (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    dataset_id bigint NOT NULL
        REFERENCES ais.ais_dataset (id)
        ON DELETE CASCADE,

    algorithm_version text NOT NULL,
    parameters jsonb NOT NULL,
    status text NOT NULL
        CHECK (status IN ('running', 'completed', 'failed')),
    error_message text,

    started_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz,

    CHECK (
        (status = 'running' AND completed_at IS NULL) OR
        (status IN ('completed', 'failed') AND completed_at IS NOT NULL)
    )
);

CREATE INDEX encounter_analysis_run_dataset_idx
    ON analysis.encounter_analysis_run (dataset_id, completed_at DESC);

CREATE TABLE analysis.vessel_encounter (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    analysis_run_id bigint NOT NULL
        REFERENCES analysis.encounter_analysis_run (id)
        ON DELETE CASCADE,

    voyage_a_id bigint NOT NULL
        REFERENCES ais.vessel_voyage (id)
        ON DELETE CASCADE,

    voyage_b_id bigint NOT NULL
        REFERENCES ais.vessel_voyage (id)
        ON DELETE CASCADE,

    started_at timestamptz NOT NULL,
    closest_at timestamptz NOT NULL,
    ended_at timestamptz NOT NULL,
    closest_position geometry(Point, 4326) NOT NULL,

    minimum_distance_metres double precision NOT NULL,
    dcpa_metres double precision NOT NULL,
    tcpa_seconds double precision NOT NULL,
    relative_speed_knots double precision NOT NULL,
    sample_count integer NOT NULL,

    CHECK (voyage_a_id < voyage_b_id),
    CHECK (started_at <= ended_at),
    CHECK (minimum_distance_metres >= 0),
    CHECK (dcpa_metres >= 0),
    CHECK (tcpa_seconds >= 0),
    CHECK (relative_speed_knots >= 0),
    CHECK (sample_count > 0),

    UNIQUE (analysis_run_id, voyage_a_id, voyage_b_id, started_at)
);

CREATE INDEX vessel_encounter_run_time_idx
    ON analysis.vessel_encounter (analysis_run_id, closest_at);

CREATE INDEX vessel_encounter_pair_idx
    ON analysis.vessel_encounter (voyage_a_id, voyage_b_id);

CREATE INDEX vessel_encounter_position_idx
    ON analysis.vessel_encounter
    USING gist (closest_position);
