ALTER TABLE ais.ais_dataset
    ADD COLUMN view_bounds double precision[];

ALTER TABLE ais.ais_dataset
    ADD CONSTRAINT ais_dataset_view_bounds_check
    CHECK (
        view_bounds IS NULL OR (
            array_ndims(view_bounds) = 1 AND
            cardinality(view_bounds) = 4 AND
            array_lower(view_bounds, 1) = 1 AND
            array_upper(view_bounds, 1) = 4 AND
            array_position(view_bounds, NULL) IS NULL AND
            view_bounds[1] BETWEEN -180 AND 180 AND
            view_bounds[2] BETWEEN -90 AND 90 AND
            view_bounds[3] BETWEEN -180 AND 180 AND
            view_bounds[4] BETWEEN -90 AND 90 AND
            view_bounds[1] < view_bounds[3] AND
            view_bounds[2] < view_bounds[4]
        )
    );

COMMENT ON COLUMN ais.ais_dataset.view_bounds IS
    'Optional initial map bounds in west, south, east, north order; bounds is used when null.';
