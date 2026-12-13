# CLAUDE.md: WikiTools design brief

## Goal
Epidemiological surveillance of deaths among elites, in the style of flu and COVID-19 monitoring.
Find populations of elites whose share of deaths by a given type (suicide, accident, homicide, ...) is abnormally high, and the year the deviation starts.
Example question: do Russian businesspeople show a higher suicide share than other elites, than other Russians, or than EU citizens, and since when?
Elite deaths come from Wikidata via SPARQL. General-public baselines come from official mortality statistics.
Full method and sources: `docs/surveillance-method.md`.

## Scope
- **Nations (P27 country of citizenship):** Ukraine Q212, Romania Q218, Bulgaria Q219, Poland Q36, Russia Q159, Turkey Q43, Belarus Q184, Serbia Q403, Slovakia Q214, Hungary Q28 (control: "illiberal democracy" without a known killing pattern), Norway Q20, Sweden Q34, Finland Q33, Estonia Q191, Latvia Q211, Lithuania Q37 (stable democracies, mostly a neutral reference). Latin America (added December 2026, every country but Brazil and Mexico): Argentina Q414, Bolivia Q750, Chile Q298, Colombia Q739, Costa Rica Q800, Cuba Q241, Dominican Republic Q786, Ecuador Q736, El Salvador Q792, Guatemala Q774, Haiti Q790, Honduras Q783, Nicaragua Q811, Panama Q804, Paraguay Q733, Peru Q419, Uruguay Q77, Venezuela Q717. Latin American former states are not handled. The app loads a few countries by default and the others on demand; ratios compare with the other loaded countries. All verified on Wikidata. The list lives only in `src/domain/countries.json` (QID, name, `code` = ISO 3166-1 alpha-2 lower case used in URLs, ISO numeric for the map) (`npm run data:add -- Q…`); adding a country must not refetch the others (see README, "Data commands").
- **Former states:** citizens of 29 former states (Soviet Union and its republics, Russian Empire, Yugoslavia variants, Czechoslovakia, Austria-Hungary, Ottoman Empire, communist-era and interwar states, ...) are assigned to today's country of their **place of death** (P20 → P17): the death is the event under study. Decided by the user in December 2026 (replacing birthplace). People who died outside the countries in scope, or without a place of death, are left out and counted on the dashboard. Direct citizens of a country in scope keep their citizenship, wherever they died.
- **Activity (P106 occupation):** business, politics, journalism, activism (environmentalist Q3578589, indigenous leader Q62933979; added December 2026), other. Occupation QIDs per group live in `src/domain/classify.js`.
- **Death types, aligned with ICD-10** so elites can be compared with official statistics: disease (A00–R99), transport accident (V01–V99), other accident (W00–X59), suicide (X60–X84), homicide (X85–Y09), undetermined intent (Y10–Y34), war and legal intervention (Y35–Y36), unknown. Map cause of death (P509, using its ICD-10 code P494 when present) and manner of death (P1196). Unknown goes to "unknown", not dropped.
- **Strata:** age group at death (from P569 and P570), sex (P21) and calendar period (year of death).

## Elite definition
Person with an occupation in the activity groups. Net worth (P2218) above a configurable threshold is an optional filter: in December 2026 only 2 deceased people in scope had a net-worth value.

## Comparisons
1. **Elites vs elites of the other loaded countries:** mortality odds ratio from a logistic regression of "death is type k" on country, activity, age group, sex and period. The most robust comparison: both sides come from the same source.
2. **Elites vs co-citizens:** standardized proportional mortality ratio (SPMR), with the country's general public as reference.
3. **Elites vs EU-27 general public:** SPMR with the EU-27 reference.

We only have deaths, not the elites at risk, so we compare shares of deaths, never mortality rates. Report 95% confidence intervals (exact Poisson for SPMR).

## Surveillance over time
- Yearly (default: 5-year window) observed vs expected deaths per country × activity × death type.
- Flag exceedance above the upper 95% bound. Estimate the onset year with segmented Poisson regression; CUSUM as a cross-check.
- Below a minimum expected count (for example 5), show "too few deaths" instead of a result.
- Control the false discovery rate (Benjamini–Hochberg) across all tests; show raw and adjusted p-values.

## Reference data (general public)
- WHO Mortality Database: main co-citizen reference (all six countries, ICD-10, age, sex, year).
- Eurostat `hlth_cd_aro`: EU-27 reference (2011 onward).
- IHME GBD 2023: only to fill gaps (Russia after 2021, Ukraine). Label it as modeled.
- Store downloaded reference files in `data/reference/` with their source URL and download date.

## Data flow
1. `queries/*.rq`: SPARQL files, one per question.
2. `src/fetch/`, `scripts/lib/pipeline.js` and the data commands in `scripts/countries.js`: run the SPARQL against https://query.wikidata.org/sparql with `Accept: application/sparql-results+json` and a descriptive User-Agent (contact from the `WIKIDATA_CONTACT` environment variable, never hard-coded). Cache results in `data/raw/`; the dataset goes to `public/data/index.json` plus one file per country, `public/data/countries/<QID>.json` (`src/domain/datasetFiles.js`), and the app loads only the countries shown.
3. `src/domain/`: pure functions for age, classification, standardization, tests and aggregation. Test each one.
4. `src/` Vue app: filters by nation, activity, death type and period. Show observed vs expected, SPMR and odds ratios with confidence intervals, a time series with flagged years, and a table of people.

## Rules
- Use TDD. Write a failing test first, then the smallest code that passes, then refactor.
- Clean code. Small functions, clear names.
- Stack: Vue 3, Vite, Pinia, Tailwind CSS, Vitest. Keep `npm test` and `npm run build` green.
- Show data caveats on the dashboard: Wikidata reporting bias towards violent deaths (show bounds with and without unknown causes), uneven coverage, missing dates, citizenship of predecessor states, gaps in Russian and Ukrainian reference data, and selection bias in who counts as elite.
- Do not invent data. If a source lacks a value, record it as missing. Never present modeled or extrapolated baselines as observed.

## Next steps (in order)
1. ~~Verify QIDs for the six countries, activity groups and death causes.~~ Done.
2. ~~Rework the classifier to the ICD-10 death types.~~ Done (ICD-10 code, reviewed table, parent classes). Still to do: add sex (P21) to the queries.
3. ~~Fetch module with a fixture test.~~ Done; extend it for the new fields.
4. Download and parse the WHO Mortality Database and Eurostat reference files, with tests on saved fixtures.
5. ~~Standardization: expected deaths and SPMR with confidence intervals.~~ Done for elites vs elites (`src/domain/compare.js`, age-band strata); extend to general-public references.
6. Mortality odds ratio regression for elites vs elites (adjusting for activity, sex, period).
7. ~~Time series: exceedance flags, onset year, false discovery rate.~~ Done (5-year bins, CUSUM, Benjamini–Hochberg).
8. ~~Dashboard views.~~ Done: cockpit dashboard with briefing, map, signal matrix, funnel, forest, time series, death mix, case list, sliding window and replay. Chart choices: `docs/surveillance-method.md`.

## Investigator and editing
`?view=investigator` lists people with a missing cause or manner of death, reads their Wikipedia biographies, scans them for keywords (up to 12 words of context, same sentence; non-Latin sentence marks handled) and lets logged-in users add P509/P1196/P21/P172/P569 with a reference on Wikidata. Modules: `src/modules/auth` (OAuth, from CategoryDownloader), `src/modules/wikiedits` (edits, from lingua-deck), `src/modules/investigator`. The server relay (`server/relay.mjs`) allows only those edits (it reads `EDITABLE` from `claims.js`: one list for the form and the server) and the user's own Meta page `User:<name>/edw` (saved keywords). Never widen the allow-list without a test. Web search results (Google) are linked, not scraped.

## Deployment
https://edw.toolforge.org, repository https://github.com/hugolpz/edw. CI (`.github/workflows/ci.yml`) tests, builds and deploys `main` through a signed upload; data are refreshed by Toolforge jobs. See `DEPLOY.md`.
