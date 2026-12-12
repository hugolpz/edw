# Elite Mortality Watch

Investigation dashboard on how the business, political and media elites of
Ukraine, Romania, Bulgaria, Poland, Russia, Turkey, Belarus, Serbia, Slovakia,
Hungary (a control), Norway, Sweden, Finland, Estonia, Latvia and Lithuania died, and whether some
death types (suicide, homicide, accidents, ...) are abnormally frequent
compared with the other countries' elites, and since when. Data comes from
Wikidata via SPARQL. Method and sources: `docs/surveillance-method.md`.

## Stack

- Vue 3, Vite, Pinia, Tailwind CSS, d3-geo with world-atlas for the map
- Vitest for tests (TDD: write the test first)

Live: <https://edw.toolforge.org/> (deployment: `DEPLOY.md`).

## Scripts

- `npm install`
- `npm run dev`: start the dev server (<http://localhost:5173/>)
- `npm test`: run unit tests
- `npm run build`: production build into `dist/`
- `npm start`: serve `dist/` and the dataset (production server, port `PORT`, default 8787)

## Data commands

The dashboard reads `public/data/elites.json` at runtime, so new data shows
on a reload, with no rebuild. Every Wikidata query result is cached in
`data/raw/` under a hash of the query: a command only downloads what is
missing. Set `WIKIDATA_CONTACT` (an email or URL) so Wikidata can identify
the tool. A full download from scratch takes about 30 minutes.

| Command | What it does |
|---|---|
| `npm run add-country -- Q20` | **addCountry**: if the country is not in the system yet, look up its English name and ISO 3166 numeric code (P299) on Wikidata and add it to `src/domain/countries.json`. Refuses an item with no ISO code (not a country). Downloads nothing. |
| `npm run fetch-country -- Q20` | **fetchCountry**: add the country first if needed (as `add-country`), then download its people and rebuild the dataset. Other countries come from the cache. |
| `npm run refresh-country -- Q20` | **refreshCountryData**: drop that country's cached queries and download them again (new deaths, corrected causes on Wikidata), then rebuild. |
| `npm run refresh-countries` | **refreshCountries**: drop the whole cache (all countries, former states, causes of death) and download everything again. |
| `npm run fetch-countries` | Download only what is missing for every country in the list, then rebuild the dataset. Alias: `npm run fetch-data`. |

A QID can also be given as a Wikidata URL. Keep the log of a long run:

```bash
npm run refresh-countries > data/fetch.log 2>&1
```

```bash
tail -f data/fetch.log
```

Notes:

- Adding a country changes the "other elites" baseline of every country, so
  earlier ratios move.
- Citizens of former states (Soviet Union, Yugoslavia, Czechoslovakia, ...,
  listed in `PREDECESSORS` in `src/domain/countries.js`) are downloaded with
  today's country of their place of death, for every country at once. Adding a
  country re-reads them from the cache. `refresh-country` does not refresh
  them; `refresh-countries` does. Their queries are split by years of death
  whenever Wikidata times out.
- Commit `src/domain/countries.json` after adding a country: on Toolforge
  each deploy installs the list from the repository (see `DEPLOY.md`).

## Layout

- `queries/`: SPARQL files
- `scripts/countries.js`: data commands; `scripts/lib/`: download pipeline and helpers
- `server/`: production server and signed deploy endpoint (Toolforge)
- `src/domain/countries.json`: countries in scope
- `src/fetch/`: SPARQL client and parsing
- `src/domain/`: pure logic (age, classification, statistics, comparisons, leads), tested first
- `src/components/`, `src/charts/`: Vue dashboard and chart helpers
- `docs/`: method, sources, chart choices

## Data caveats

- Only about 9% of deaths have a recorded cause, and violent deaths are recorded far more often than illness.
- Famous people are over-represented in Wikidata. Citizens of former states count for the country where they died.
- Comparisons are between elites of different countries; general-public and EU baselines are not implemented yet.

## License

ISC, see `LICENSE`.
