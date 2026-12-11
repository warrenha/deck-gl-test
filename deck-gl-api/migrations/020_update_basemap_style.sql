UPDATE app.basemap
SET style_overrides = $overrides${
        "land_area": [
            {
                "value": "#b0b0b0",
                "property": "fill-color",
                "propertyType": "paint"
            }
        ],
        "land-grass": [
            {
                "value": "#b7b7b7",
                "property": "fill-color",
                "propertyType": "paint"
            }
        ],
        "depth-areas": [
            {
                "value": "#e9f7ff",
                "property": "fill-color",
                "propertyType": "paint"
            },
            {
                "value": 1,
                "property": "fill-opacity",
                "propertyType": "paint"
            }
        ],
        "land_outline": [
            {
                "value": 0.5,
                "property": "line-layer-opacity",
                "propertyType": "paint"
            }
        ],
        "street-trunk": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "contour-lines": [
            {
                "value": "#d8e8f0",
                "property": "line-color",
                "propertyType": "paint"
            },
            {
                "value": 0.8,
                "property": "line-width",
                "propertyType": "paint"
            }
        ],
        "street-primary": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "land-vegetation": [
            {
                "value": "#c0c0c0",
                "property": "fill-color",
                "propertyType": "paint"
            }
        ],
        "street-motorway": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "land-agriculture": [
            {
                "value": "#a7a7a7",
                "property": "fill-color",
                "propertyType": "paint"
            }
        ],
        "TSS-separation-line": [
            {
                "value": "#b8b8b8",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "TSS-separation-zone": [
            {
                "value": "#a0a0a0",
                "property": "fill-color",
                "propertyType": "paint"
            }
        ],
        "street-trunk:outline": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "street-primary:outline": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "TSS-separation-boundary": [
            {
                "value": "#b8b8b8",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "street-motorway:outline": [
            {
                "value": "#a0a0a0",
                "property": "line-color",
                "propertyType": "paint"
            }
        ],
        "TSS-separation-lane-arrows": [
            {
                "value": "#a0a0a0",
                "property": "icon-color",
                "propertyType": "paint"
            }
        ]
    }$overrides$::jsonb,
    updated_at = now()
WHERE name = 'OpenWaters SeaMap';
