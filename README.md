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
- `npm run dev`: start the dev server (<http://localhost:8079/>, fixed port: the local OAuth consumer is registered for it)
- `npm test`: run unit tests
- `npm run build`: production build into `dist/`
- `npm start` (or `npm run server`): serve `dist/` and the dataset, plus login and edits (production server, port `PORT`, default 8080)

Local work with login needs both, each in its own terminal: `npm run dev`
(the app, <http://localhost:8079/>) and `npm run server` (login and edits on
port 8080; Vite forwards `/auth` and `/api` to it). Without the server the
site is read-only.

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

## Sharing a view

The dashboard opens on Ukraine · homicide. Its settings live in the address,
so any view can be shared: the **Share** button copies the link.

```
?country=Q212&type=homicide&activity=all&among=recorded&from=1990&to=2026
```

`country` is a QID from `src/domain/countries.json`; `type` a death type with
dashes (`war-execution`, `transport-accident`); `activity` `all`, `business`,
`politics` or `journalism`; `among` `recorded` (deaths with a recorded cause)
or `all`; `from` and `to` years of death. Unknown values are ignored.

## Investigator

The **Investigator** view (`?view=investigator`) helps fill the gaps that
limit the statistics: about 9 in 10 deaths have no recorded cause.

1. **Focus** on a missing piece of information (cause of death, manner of
   death, or both) and a nationality; a bar per country shows where the gaps are.
2. **Case files**: the people with that gap, most recent deaths first.
3. **Sources**: for the selected person, the Wikipedia biographies in English
   and in the languages of their countries (link, lead section, categories,
   with death-related categories highlighted), plus Google and Google News
   searches that open in a new tab (the tool does not read search results).
4. **Keywords**: each biography is scanned for your keywords; every hit is
   shown with up to 12 words before and after, within its sentence. Sentences
   end at Latin and non-Latin marks (Chinese and Japanese 。！？, Hindi ।,
   Arabic ؟, Urdu ۔, Armenian ։, Amharic ።, Burmese ။, Khmer ។) and at line
   breaks; initials and abbreviations such as "A. Petrov" or "Dr." do not
   end a sentence. "Scan the first 20 people" counts
   hits across the list. Logged-in users can save their keywords to their
   Meta page `User:<name>/edw`, and get them back on their next visit.
5. **Edit Wikidata**: the form first shows what the item already says
   (cause and manner of death). Logged-in users then add a missing value in
   four steps: which property, the value (frequent values as quick picks, or
   a Wikidata search), a reference URL (the links cited in the biographies are
   offered, likely obituaries first, since Wikipedia itself is not accepted as
   a source), and a one-sentence check of what will be written. The retrieval
   date (P813) is added with the URL (P854). The item is read again just before
   writing, so a value added meanwhile is never duplicated; existing values are
   never changed from here. Saved edits are listed with a link to each diff.

The login state shows in the header ("Logged in as …", with a link to your
Wikidata contributions) and at the top of the Investigator. A refused or
failed login is reported there, and in the server log.

Login (Wikimedia OAuth 2.0) is optional: without the OAuth settings on the
server, the site is read-only and the Investigator still lists gaps and
sources. Setup: `DEPLOY.md`, "Wikimedia login". For login during development,
run `npm run server` (with a `.env`, port 8080) next to `npm run dev`; Vite
forwards `/auth` and `/api` to it.

## Layout

- `queries/`: SPARQL files
- `scripts/countries.js`: data commands; `scripts/lib/`: download pipeline and helpers
- `server/`: production server, signed deploy endpoint, Wikimedia login (`auth.mjs`) and edit relay with its allow-list (`relay.mjs`)
- `src/modules/auth/`: OAuth 2.0 + PKCE client, login state and button (from CategoryDownloader)
- `src/modules/wikiedits/`: Wikidata statement and reference edits, item search, keyword page on Meta (from lingua-deck)
- `src/modules/investigator/`: gaps, sources, keyword-in-context scan, and the Investigator view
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
