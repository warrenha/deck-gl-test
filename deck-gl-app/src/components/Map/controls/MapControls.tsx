import CoordinateControl from './CoordinateControl'
import FullscreenControl from './FullscreenControl'
import NavigationControl from './NavigationControl'
import ScaleControl from './ScaleControl'

import type { Map as MapLibreMap } from 'maplibre-gl'

type MapControlsProps = {
    map: MapLibreMap
}

function MapControls(props: MapControlsProps) {
    const { map } = props

    return (
        <>
            <CoordinateControl map={map} />
            <NavigationControl map={map} />
            <FullscreenControl map={map} />
            <ScaleControl map={map} />
        </>
    )
}

export default MapControls
