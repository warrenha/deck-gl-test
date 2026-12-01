export type StyleOverride = {
    propertyType: 'paint' | 'layout'
    property: string
    value: unknown
}

export type StyleOverrides = Record<string, StyleOverride[]>

export type Basemap = {
    id: string
    name: string
    styleUrl: string
    bounds: [west: number, south: number, east: number, north: number]
    padding: number
    styleOverrides: StyleOverrides
    styleHideLayers: string[]
}
