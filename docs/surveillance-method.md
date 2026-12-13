# Surveillance method: abnormal causes of death among elites

Status: 2026-12-12. Comparison 1 (elites vs elites), signals, onset and the dashboard are implemented; comparisons 2 and 3 (general public, EU-27) are not yet.

## Question

Does a population of elites (for example Russian businesspeople) show an
abnormally high share of a death type (suicide, accident, homicide, ...)
compared with:

1. elites of the other countries in scope (on the dashboard: the other countries loaded),
2. their own co-citizens (general public),
3. the EU-27 general public,

and if so, **from which year** does the deviation start?

The design follows public-health surveillance (flu, COVID-19, EuroMOMO excess
mortality): build an expected baseline, compare observed against expected,
and flag statistically significant excess and its onset.

## Core constraint: we only have deaths

Wikidata lists elites who died, but not the living elites at risk, so we cannot
compute mortality *rates* (deaths per person-year). We can compute the
**share** of deaths by type. The standard epidemiological tools for this are:

- **Proportional mortality ratio (PMR):** observed deaths of type k divided by
  the deaths expected if the group had the reference population's mix of causes.
- **Standardized PMR (SPMR):** the same, with expected deaths summed over
  strata of age at death, sex and calendar period:

  `E_k = Σ_strata (elite deaths in stratum) × (reference share of type k in stratum)`

  `SPMR_k = O_k / E_k`, 95% CI from the exact Poisson interval on `O_k`.
- **Mortality odds ratio (MOR):** logistic regression of "death is type k" on
  country, activity, age group, sex and period, among elite deaths. Used for
  comparison 1 (elites vs elites), where both sides come from the same source.

A high SPMR means "a larger share of their deaths is of type k", not "they die
of k more often". A group that dies less of disease shows a higher share of
everything else. Always report shares together with the age profile.

## Emergence over time ("starting in year YYYY")

For each country × activity × death type:

1. **Yearly series** of observed `O_k(t)` and expected `E_k(t)`.
2. **Exceedance flag:** year t is flagged when `O_k(t)` is above the upper 95%
   Poisson bound of `E_k(t)` (one-sided). Same idea as EuroMOMO z-scores.
3. **Onset:** segmented Poisson regression of `O_k(t)` with offset `log E_k(t)`,
   searching for a single change point; report the year and its confidence
   interval. CUSUM on the standardized residuals as a cross-check.
4. **Small numbers:** elite deaths of one type in one country are often 0–5 per
   year. Use 5-year windows by default, exact tests only, and report "too few
   deaths" below a minimum expected count (for example `E_k < 5`).
5. **Multiple testing:** 6 countries × 4 activities × ~7 death types × many
   years produce many tests. Control the false discovery rate
   (Benjamini–Hochberg) and show raw and adjusted p-values.

## Death types aligned with ICD-10

The reference data use ICD-10, so the elite death types must map onto ICD-10
groups. Proposed types (replacing health / war / accident / old age):

| Type | ICD-10 | Wikidata source |
|---|---|---|
| Disease | A00–R99 (split later: neoplasms C00–D48, circulatory I00–I99) | cause (P509) with ICD-10 code (P494), or subclass of disease |
| Transport accident | V01–V99 | cause subclass of traffic collision / aviation accident |
| Other accident | W00–X59 | manner of death = accident (Q171558), other causes |
| Suicide | X60–X84 | manner of death = suicide (Q10737) |
| Homicide | X85–Y09 | manner of death = homicide (Q149086) |
| Undetermined intent | Y10–Y34 | manner of death = undetermined |
| War and legal intervention | Y35–Y36 | killed in action (Q210392), capital punishment (Q8454) |
| Unknown | R99 / no data | no cause and no manner |

Many Wikidata disease items carry an ICD-10 code (P494), which gives a direct
mapping instead of hand-made lists.

## Biases to report on the dashboard

- **Reporting bias (the largest):** Wikidata records a cause far more often for
  violent or newsworthy deaths than for ordinary illness. Shares computed only
  over known causes inflate suicide, accident and homicide. Report two bounds:
  - lower bound: denominator = all deaths, unknown included;
  - upper bound: denominator = deaths with a known cause.
- **Comparison 1 is the most robust** because both sides share the same source.
  It is still biased if media attention differs by country (for example
  "sudden deaths" of Russian managers get more coverage, so more causes are
  recorded).
- **Citizenship:** people recorded only as citizens of a former state (Soviet
  Union, Yugoslavia, Czechoslovakia, Ottoman Empire, ...) are assigned to
  today's country of their place of death, since the death is the event
  under study. A Soviet minister who died in Kyiv counts for Ukraine,
  wherever they were born; one who died in Kazakhstan, or in exile abroad,
  is left out. Moscow concentrates Soviet-era deaths, so Russia gains most.
  Contested places (Crimea) can count for two countries. People recorded
  directly as citizens of a country in scope keep that country, wherever
  they died.
- **Age:** elites die older than the general public; never compare crude shares.
- **Reference gaps:** Russian cause-of-death data are restricted since 2022–2024
  and recent Ukrainian data are sparse. Recent baselines for these two
  countries must be extrapolated from earlier trends or taken from modeled
  estimates (GBD), and labeled as such.
- **Selection:** "elite" = occupation in business, politics, journalism or activism (environmentalists, indigenous leaders).
  Net-worth values cover almost no deceased person (2 found in December 2026).

## General-public reference data

| Source | Countries in scope | Breakdown | Years | Access |
|---|---|---|---|---|
| [Eurostat causes of death (`hlth_cd_aro`, counts; `hlth_cd_asdr2`, standardized rates)](https://ec.europa.eu/eurostat/statistics-explained/index.php/Causes_of_death_statistics) | EU-27, Bulgaria, Romania, Poland; Türkiye partly | European shortlist of ~86 causes, sex, age | 2011 onward | Free, no account; Eurostat API (JSON-stat) |
| [WHO Mortality Database](https://platform.who.int/mortality/about/frequently-asked-questions) | All six (coverage varies by year) | ICD code, year, age, sex | 1950 onward | Free raw CSV files ([about](https://platform.who.int/mortality/about/about-the-who-mortality-database)) |
| [WHO Europe European Mortality Database (MDB)](https://gateway.euro.who.int/en/datasets/) | All six | 67 causes, age, sex | 1980 onward | Free, European Health Information Gateway |
| [Human Cause-of-Death Data (HCD@HMD)](https://mortality.org/Data/HCD) | Russia, Ukraine, Poland, Romania (Bulgaria not confirmed) | Harmonized across ICD revisions, age, sex | about 1965–2014 (2017 list) | Free, registration |
| [IHME Global Burden of Disease (GBD 2023)](https://healthdata.org/data-visualization/gbd-results) | All six + EU | 288 causes, age, sex | 1990–2023 | Free account, non-commercial; modeled estimates, not registrations |
| [TurkStat death and cause of death statistics](https://ghdx.healthdata.org/series/turkey-death-and-cause-death-statistics) | Türkiye | ICD-10 underlying cause | annual, latest 2025 | Free; series break in 2018 |
| Rosstat / [RusFMD (HSE)](https://www.nes.ru/demogr-fermort-data?lang=en) | Russia | cause, age, sex, region | RusFMD to 2022 | Rosstat restricted ([Meduza, 2025](https://meduza.io/en/feature/2025/07/14/no-births-no-deaths-no-data); [iStories, 2026](https://istories.media/en/stories/2026/11/23/russia-is-hiding-its-mortality-data-even-from-its-own-agencies/)) |

Recommended baseline stack:

1. **WHO Mortality Database** as the main co-citizen reference (one format,
   all six countries, ICD-10 codes).
2. **Eurostat `hlth_cd_aro`** for the EU-27 reference.
3. **GBD 2023** only to fill gaps (Russia after 2021, Ukraine), flagged as modeled.

Not yet verified: exact latest year per country in the WHO files, Bulgaria in
HCD, Ukrstat availability after 2019, and the Eurostat API query syntax.

## Visual language of the dashboard

Each chart answers one surveillance question. They share one color code:
a fixed color per death type (validated dark palette), and a diverging
blue–gray–red scale for ratios (blue = less than other elites, gray = as
expected, red = more), on a log scale saturating at ¼× and 4×.

| Chart | Question it answers | Why this form |
|---|---|---|
| **Signal matrix** (heatmap, country × death type) | Where should we look? | Every comparison at once; ◆ marks the cells that survive the false-discovery correction, so color alone never claims a finding. |
| **World map** | Where is it, geographically? | Orientation and storytelling; same diverging scale as the matrix. Click a country to open its file. |
| **Surveillance time series** (observed vs expected with a 95% band, as in EuroMOMO) | When did it start? | Flagged 5-year bins in red, an onset marker from CUSUM, the current window shaded. |
| **CUSUM chart** (separate, below) | Is the excess sustained or a one-off? | Cumulative standardized excess against an alarm line. Kept as its own chart: one y-axis per chart. |
| **Funnel plot** (ratio vs expected deaths, 95% and 99.8% limits) | Is this country's excess more than chance? | The standard way to compare small and large populations fairly: small countries swing widely by chance and the funnel shows how widely. |
| **Forest plot** (ratio with 95% CI per death type) | What is this country's whole profile? | Point estimate plus uncertainty; a bar crossing 1× is not conclusive. |
| **Death mix** (100% stacked bars of recorded causes, with % missing) | What is the raw material? | Shows the share of each type and, beside it, how much is missing. |
| **Case list** | Who are the people behind the numbers? | Every count links back to its Wikidata record. |

**Why not candlesticks?** A candlestick encodes open, high, low and close
over a trading period. Mortality bins have no open or close, and drawing
min–max boxes would suggest a spread that the data do not have. The honest
equivalent of the candle's range is the **confidence interval** (forest plot)
and the **expected band** (time series).

**Sliding window and replay:** with about 1,900 deaths that have a recorded
cause, single years are too sparse. The year filter sets a window (5 to 30
years); Replay slides it one year at a time, and every chart except the time
series is recomputed for the window. The time series always shows the whole
period, with the window shaded, so the reader keeps the context.

**Storytelling rules:** the briefing text is generated from the computed
results only (`src/domain/leads.js`); it states counts, expected counts,
ratios and intervals, and always sits next to the limits ("Before you
publish"). It never names a suspected cause.
