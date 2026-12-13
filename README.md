# Elite Mortality Watch

Investigation dashboard on how the business, political and media elites of
34 countries died, and whether some death types (suicide, homicide,
accidents, ...) are abnormally frequent compared with the elites of the other
countries loaded, and since when. Europe: Ukraine, Romania, Bulgaria, Poland,
Russia, Turkey, Belarus, Serbia, Slovakia, Hungary (a control), Norway,
Sweden, Finland, Estonia, Latvia and Lithuania. Latin America: every country
but Brazil and Mexico (Argentina, Bolivia, Chile, Colombia, Costa Rica, Cuba,
Dominican Republic, Ecuador, El Salvador, Guatemala, Haiti, Honduras,
Nicaragua, Panama, Paraguay, Peru, Uruguay, Venezuela). Data comes from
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

The dashboard reads the dataset at runtime, so new data shows on a reload,
with no rebuild. It is split so the page only downloads what it shows:

- `public/data/index.json`: the countries (name, region, number of people,
  file), the causes of death and the former-state counts; small.
- `public/data/countries/<QID>.json`: the people of one country. A person
  with two citizenships in scope is in both files.

The page loads Ukraine, Russia, Belarus and Poland by default; the
"Countries compared" panel (or a grey country on the map) loads others. Each
ratio compares a country with the **other loaded countries**, so the choice
of countries changes the ratios. A dataset in the old single-file format
(`public/data/elites.json`) is still read when no index exists; the next
build removes it. `DATA_DIR` writes the dataset to another folder. Every Wikidata query result is cached in
`data/raw/`:

- one file per country and occupation group (business, politics,
  journalism, activism): the country's direct citizens who died;
- one file per former state, group and year range: their citizens, assigned
  to a country by place of death;
- `causes.json`: every cause or manner of death met so far, one entry per item.

A file's name carries a hash of its query text, so editing a query in
`queries/` makes all of that query's files missing. A former-state year range
that failed is not saved, so it counts as missing too. Every build goes through
**all** countries of `countries.json` (new ones included) and downloads only
the files that are missing. It never downloads an existing file again: new deaths and
Wikidata edits to people already downloaded only arrive with a refresh. Set `WIKIDATA_CONTACT` (an email or URL) so Wikidata can identify
the tool. A full download from scratch takes about 30 minutes.

| Command | What it does |
|---|---|
| `npm run data:add -- Q20 Europe` | List a country in `src/domain/countries.json`: English name, two-letter country code (P297, for links) and ISO 3166 numeric code (P299, for the map) from Wikidata, region for the picker (`Other` if left out). Refuses an item without both codes. No download. |
| `npm run data:sync` | Download missing cache files (new countries, edited queries, failed year ranges, new causes), then write the dataset. Existing files are not downloaded again. |
| `npm run data:refresh -- Q20` | Re-download one country's direct citizens, then sync. Keeps the former-state files and `causes.json`. |
| `npm run data:reset` | Delete the whole cache and download everything again (about 30 minutes). |

To add a country: `data:add`, then `data:sync`.

A QID can also be given as a Wikidata URL. Keep the log of a long run:

```bash
npm run data:reset > data/fetch.log 2>&1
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
  country re-reads them from the cache. `data:refresh` does not refresh
  them; `data:reset` does. Their queries are split by years of death
  whenever Wikidata times out.
- Commit `src/domain/countries.json` after adding a country: on Toolforge
  each deploy installs the list from the repository (see `DEPLOY.md`).

## Sharing a view

The dashboard opens on Ukraine · homicide, ages at death 18–70 (people whose
age is unknown are always kept). Its settings live in the address,
so any view can be shared: the **Share** button copies the link.

```
?countries=ua,pl,ru,by&country=ua&type=homicide&activity=all&among=recorded&from=1990&to=2026&age=18-70
```

`countries` (the loaded countries) and `country` (the focus) use web-domain
country codes, ISO 3166-1 alpha-2 in lower case (`ua`, `ru`, `co`): the `code`
of each country in `src/domain/countries.json`, its conversion table to QIDs.
QIDs (`Q212`) are still read, so older links keep working. `type` a death type with
dashes (`war-execution`, `transport-accident`); `activity` `all`, `business`,
`politics`, `journalism` or `activism`; `among` `recorded` (deaths with a recorded cause)
or `all`; `from` and `to` years of death; `age` an age-at-death range
(`18-70`) or `all`. Unknown values are ignored.

## Missing on Wikidata

The dashboard's case list (the people of the country and death type in
focus) reads their gender and ethnic group from Wikidata. Every person row,
there and in the Investigator's case files, ends with five small letters,
lit in red when Wikidata lacks the field: **C** cause of death (P509),
**M** manner of death (P1196), **G** sex or gender (P21), **E** ethnic group
(P172), **B** date of birth (P569). A dot means not checked yet.

The same request reads each person's cause and manner of death on Wikidata
now. When they differ from the snapshot, the row says so: **Case resolved on
Wikidata** (nothing in the snapshot, a cause or manner now), **New evidence
on Wikidata** (one added or replaced), **Evidence withdrawn on Wikidata**
(removed). The Investigator's case files show an **Updated** tag. New causes
are classified with the same rules as the download (`queries/cause-info.rq`).

The **Case updates** panel, under the case list, asks Wikidata once per
loaded country which deceased citizens were edited since the snapshot and
now carry a cause or manner, then compares them, with everyone already read.
Ratios and charts stay on the snapshot until the next download. Not covered:
a cause removed from someone not listed yet, and citizens of former states
(counted by place of death) until they appear in a list.

On the map, Shift+click removes a loaded country from the comparison.

## Investigator

The **Investigator** view (`?view=investigator`) helps fill the gaps that
limit the statistics: about 9 in 10 deaths have no recorded cause.

1. **Focus** on a missing piece of information (cause of death, manner of
   death, both, sex or gender, ethnic group, date of birth), a nationality, an activity and an age at death (18–70 by
   default, unknown ages kept); a bar per country shows where the gaps are.
2. **Case files**: the people with that gap, most recent deaths first.
   A search box narrows them: every word must match one of a person's
   values (name, QID, country, dates, age, activity, causes, gender, ethnic
   group), ignoring case and accents, such as `2022 russia journalism`.
   Gender (P21) and ethnic group (P172) are not in the dataset: they are
   read from the Wikidata Query Service for the people in focus, 1,000 at a
   time ("Check 1,000 more"), and the counts only cover people checked.
3. **Sources**: for the selected person, the Wikipedia biographies in English
   and in the languages of their countries (link, lead section, categories,
   with death-related categories highlighted), plus a Google search for
   `"<name>" death and cause` and a Google News search for `"<name>" death`,
   opened in a new tab (the tool does not read search results).
4. **Keywords**: each biography is scanned for your keywords; every hit is
   shown with up to 12 words before and after, within its sentence. Sentences
   end at Latin and non-Latin marks (Chinese and Japanese 。！？, Hindi ।,
   Arabic ؟, Urdu ۔, Armenian ։, Amharic ።, Burmese ။, Khmer ។) and at line
   breaks; initials and abbreviations such as "A. Petrov" or "Dr." do not
   end a sentence. "Scan the first 100 people" counts
   hits across the list (the people the case files search leaves, if any). Logged-in users can save their keywords to their
   Meta page `User:<name>/edw`, and get them back on their next visit.
5. **Edit Wikidata**: the form first shows what the item already says
   (cause and manner of death, sex or gender, ethnic group, date of birth).
   A date of birth is typed as a year, a month or a day (YYYY, YYYY-MM,
   YYYY-MM-DD) and saved at that precision. When the source only gives an
   age at death, the form works out the birth range from the date of death on
   Wikidata (to the day, month or year) and saves the year holding most of
   it, with the qualifiers earliest date (P1319), latest date (P1326) and
   sourcing circumstances (P1480) = circa. Logged-in users then add a missing value in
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
