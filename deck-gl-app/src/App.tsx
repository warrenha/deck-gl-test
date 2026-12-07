import Map from './components/Map/Map'

import type { ReactElement } from 'react'

const App = (): ReactElement => {
    return (
        <main>
            <header className="page-header">
                <h1>MapLibre + deck.gl example</h1>
          <p>Animated AIS vessel voyages rendered with deck.gl’s TripsLayer, over a MapLibre map with an Open Waters basemap.
          </p>
            </header>
            <Map />
            <div className="map-footer-space" aria-hidden="true" />
        </main>
    )
}

export default App
