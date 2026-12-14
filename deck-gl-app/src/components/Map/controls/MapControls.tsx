import CoordinateControl from './CoordinateControl'
import FullscreenControl from './FullscreenControl'
import NavigationControl from './NavigationControl'
import PlaybackControl from './PlaybackControl'
import ScaleControl from './ScaleControl'

import type { Map as MapLibreMap } from 'maplibre-gl'

type MapControlsProps = {
    map: MapLibreMap
    playing: boolean
    showPlayback: boolean
    onPlayingChange: (playing: boolean) => void
}

const MapControls = (props: MapControlsProps) => {
    const { map, playing, showPlayback } = props

    return (
        <>
            <CoordinateControl map={map} />
            <NavigationControl map={map} />
            <FullscreenControl map={map} />
            {showPlayback && <PlaybackControl map={map} playing={playing} onPlayingChange={props.onPlayingChange} />}
            <ScaleControl map={map} />
        </>
    )
}

export default MapControls
