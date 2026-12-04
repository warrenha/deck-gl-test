import { ScaleControl as MapLibreScaleControl } from 'maplibre-gl'
import { useEffect } from 'react'

import type { Map as MapLibreMap } from 'maplibre-gl'

type ScaleControlProps = {
    map: MapLibreMap
}

const ScaleControl = (props: ScaleControlProps) => {
    const { map } = props

    useEffect(() => {
        const control = new MapLibreScaleControl({ unit: 'nautical' })

        map.addControl(control, 'bottom-left')

        return () => {
            if (map.hasControl(control)) map.removeControl(control)
        }
    }, [map])

    return null
}

export default ScaleControl
