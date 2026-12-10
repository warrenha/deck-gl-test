const EarthRadiusMetres = 6_371_008.8
const DegreesToRadians = Math.PI / 180
const RadiansToDegrees = 180 / Math.PI

export const createProjection = (referenceLatitude: number) => {
    const longitudeScale = EarthRadiusMetres * Math.cos(referenceLatitude * DegreesToRadians)

    return {
        project: (longitude: number, latitude: number): [x: number, y: number] => [
            longitude * DegreesToRadians * longitudeScale,
            latitude * DegreesToRadians * EarthRadiusMetres
        ],
        unproject: (x: number, y: number): [longitude: number, latitude: number] => [
            x / longitudeScale * RadiansToDegrees,
            y / EarthRadiusMetres * RadiansToDegrees
        ]
    }
}
