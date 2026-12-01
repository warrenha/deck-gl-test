CREATE SCHEMA IF NOT EXISTS app;

CREATE TABLE app.basemap (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL UNIQUE,
    style_url text NOT NULL,
    bounds double precision[] NOT NULL,
    padding smallint NOT NULL DEFAULT 0
        CHECK (padding >= 0),
    style_overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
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
    ),
    CHECK (jsonb_typeof(style_overrides) = 'object')
);

CREATE UNIQUE INDEX basemap_one_active_idx
    ON app.basemap (is_active)
    WHERE is_active;

INSERT INTO app.basemap (
    name,
    style_url,
    bounds,
    padding,
    style_overrides,
    is_active
)
VALUES (
    'OpenWaters SeaMap',
    'https://tiles.openwaters.io/seamap/style.json',
    ARRAY[-6.5, 48.2, 4.5, 52.2]::double precision[],
    24,
    $overrides${
        "depth-areas": [
            {"propertyType": "paint", "property": "fill-color", "value": "#e9f7ff"},
            {"propertyType": "paint", "property": "fill-opacity", "value": 1}
        ],
        "contour-lines": [
            {"propertyType": "paint", "property": "line-color", "value": "#d8e8f0"},
            {"propertyType": "paint", "property": "line-width", "value": 0.8}
        ],
        "soundings": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "restricted-areas": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "restricted-areas-fill": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "cables-pipes": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "transport-rail:outline": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "ferry": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "landmarks": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "harhours": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ],
        "label-water": [
            {"propertyType": "layout", "property": "visibility", "value": "none"}
        ]
    }$overrides$::jsonb,
    true
);
