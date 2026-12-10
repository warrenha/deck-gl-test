declare module 'd3-hexbin' {
    export interface HexbinBin<Datum> extends Array<Datum> {
        x: number
        y: number
    }

    export interface HexbinGenerator<Datum> {
        (data: Datum[]): Array<HexbinBin<Datum>>
        extent(value: [[number, number], [number, number]]): this
        hexagon(radius?: number): string
        radius(value: number): this
        x(accessor: (d: Datum) => number): this
        y(accessor: (d: Datum) => number): this
    }

    export function hexbin<Datum>(): HexbinGenerator<Datum>
}
