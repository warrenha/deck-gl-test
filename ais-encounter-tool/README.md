# AIS encounter analysis tool

This offline tool analyzes one static AIS dataset, resamples vessel tracks onto regular time intervals, finds nearby vessel
pairs, calculates observed and predicted closest approaches, groups consecutive observations into encounter episodes, and
saves the summarized results in the `analysis` database schema.

Apply the analysis migration from the `docker` directory:

```sh
./apply-migration.sh ../deck-gl-api/migrations/019_create_encounter_analysis.sql
```

Create the tool environment file and set the PostgreSQL password:

```sh
cp ais-encounter-tool/.env.example ais-encounter-tool/.env
```

Run the analysis for dataset 6 from the repository root:

```sh
pnpm dev:encounters -- --dataset 6
```

The defaults are a 60-second sampling interval, a five-minute maximum interpolation gap, a five-nautical-mile candidate
search radius, a one-nautical-mile encounter threshold, and a 30-minute CPA prediction horizon. Pairs where both vessels
are moving below 0.5 knots are excluded by default to avoid treating stationary anchorage traffic as potential encounters.
See all options with:

```sh
pnpm dev:encounters -- --help
```

Each execution creates an `analysis.encounter_analysis_run` row containing its algorithm version and parameters. Successful
runs save one `analysis.vessel_encounter` row per encounter episode. Previous runs are retained so that results remain
traceable when parameters or the algorithm change.

The API returns the latest completed run and its encounter points from:

```text
GET /api/datasets/:datasetId/encounters
```

The frontend uses this response for the CPA/TCPA hexbin chart after the main voyage response has loaded.
