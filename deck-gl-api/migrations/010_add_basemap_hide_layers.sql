ALTER TABLE app.basemap
    ADD COLUMN style_hide_layers text[] NOT NULL DEFAULT ARRAY[]::text[],
    ADD CONSTRAINT basemap_style_hide_layers_no_nulls
        CHECK (array_position(style_hide_layers, NULL) IS NULL);

WITH hidden_layers AS (
    SELECT
        basemap.id,
        array_agg(layer.key ORDER BY layer.key) AS layer_ids
    FROM app.basemap AS basemap
    CROSS JOIN LATERAL jsonb_each(basemap.style_overrides) AS layer(key, overrides)
    WHERE jsonb_typeof(layer.overrides) = 'array'
      AND jsonb_array_length(layer.overrides) = 1
      AND layer.overrides->0 @> '{
          "propertyType": "layout",
          "property": "visibility",
          "value": "none"
      }'::jsonb
    GROUP BY basemap.id
)
UPDATE app.basemap AS basemap
SET style_hide_layers = hidden_layers.layer_ids,
    style_overrides = basemap.style_overrides - hidden_layers.layer_ids,
    updated_at = now()
FROM hidden_layers
WHERE hidden_layers.id = basemap.id;
