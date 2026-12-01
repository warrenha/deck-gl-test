CREATE TABLE app.ais_dataset (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE,
    voyage_date date NOT NULL,
    bounds double precision[] NOT NULL,
    is_active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        array_ndims(bounds) = 1 AND
        cardinality(bounds) = 4 AND
        array_lower(bounds, 1) = 1 AND
        array_upper(bounds, 1) = 4 AND
        array_position(bounds, NULL) IS NULL AND
        bounds[1] BETWEEN -180 AND 180 AND
        bounds[2] BETWEEN -90 AND 90 AND
        bounds[3] BETWEEN -180 AND 180 AND
        bounds[4] BETWEEN -90 AND 90 AND
        bounds[1] < bounds[3] AND
        bounds[2] < bounds[4]
    )
);

CREATE UNIQUE INDEX ais_dataset_one_active_idx
    ON app.ais_dataset (is_active)
    WHERE is_active;

INSERT INTO app.ais_dataset (name, voyage_date, bounds, is_active)
VALUES (
    'English Channel 2026-11-30',
    DATE '2026-11-30',
    ARRAY[-6.5, 48.2, 4.5, 52.2]::double precision[],
    true
);
