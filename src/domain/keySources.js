// Outside indexes and databases to monitor alongside the deaths of elites:
// corruption, attacks on journalists, and the state of democracy.
// `topic`: Corruption, Journalism or Democracy, shown as a tag.
// Each card can show a screenshot of the source's world map, from
// public/sources/<slug>.png: the site does not frame foreign pages.

export const KEY_SOURCES = [
  {
    slug: 'corruption-perceptions-index',
    topic: 'Corruption',
    title: 'Corruption Perceptions Index (CPI)',
    author: 'Transparency International',
    description: 'Ranks over 180 countries and territories on a 0–100 scale based on perceived levels of public-sector corruption from expert and business surveys. Data since 1995 (first edition: 45 countries).',
    url: 'https://www.transparency.org/en/cpi/2025',
    mapUrl: 'https://www.transparency.org/en/cpi/2025#page-select-title',
  },
  {
    slug: 'political-corruption-index',
    topic: 'Corruption',
    title: 'Political Corruption Index',
    author: 'Varieties of Democracy (V-Dem) Institute',
    description: 'Tracks high-level bribery, embezzlement, and corruption across executive, legislative, judicial, and bureaucratic branches using country expert assessments. Data since 1789.',
    url: 'https://www.v-dem.net/data_analysis/MapGraph/',
    mapUrl: 'https://ourworldindata.org/grapher/political-corruption-index',
  },
  {
    slug: 'cpj-database-attacks-on-the-press',
    topic: 'Journalism',
    title: 'Database of Attacks on the Press & Global Impunity Index',
    author: 'Committee to Protect Journalists (CPJ)',
    description: 'Tracks journalists and media workers killed, imprisoned, or missing worldwide by country and year, alongside unsolved murder rates. Data since 1992.',
    url: 'https://cpj.org/data/killed/country/',
    mapUrl: 'https://cpj.org/data/killed/country/',
  },
  {
    slug: 'rsf-world-press-freedom-index',
    topic: 'Journalism',
    title: 'World Press Freedom Index & Press Freedom Barometer',
    author: 'Reporters Without Borders (RSF)',
    description: 'Ranks 180 countries and territories on press freedom and logs real-time and annual counts of killed, detained, missing, and hostage journalists. Data since 2002 (index published yearly since then).',
    url: 'https://rsf.org/en/index',
    mapUrl: 'https://reflex.rsf.org/en/map/2025',
  },
  {
    slug: 'unesco-observatory-killed-journalists',
    topic: 'Journalism',
    title: 'Observatory of Killed Journalists',
    author: 'UNESCO',
    description: 'Compiles official UN data on killed journalists and media workers since 1993 alongside judicial inquiry and impunity statuses by country. Data since 1993 (judicial follow-up since 2006; online since 2018).',
    url: 'https://www.unesco.org/en/safety-journalists/observatory',
    mapUrl: 'https://www.unesco.org/en/safety-journalists/observatory/statistics?#map-container',
  },
  {
    slug: 'eiu-democracy-index',
    topic: 'Democracy',
    title: 'Democracy Index',
    author: 'Economist Intelligence Unit (EIU)',
    description: 'Scores 167 countries and territories from 0 to 10 across five categories and classifies them from full democracies to authoritarian regimes. Data since 2006 (every two years until 2010, then yearly).',
    url: 'https://www.eiu.com/n/campaigns/democracy-index-2025/',
    mapUrl: 'https://ourworldindata.org/grapher/democracy-index-eiu',
  },
  {
    slug: 'v-dem-democracy-report',
    topic: 'Democracy',
    title: 'V-Dem Democracy Report',
    author: 'Varieties of Democracy (V-Dem) Institute',
    description: 'Annual report and dataset featuring hundreds of indicators measuring electoral, liberal, participatory, deliberative, and egalitarian democracy. Reports since 2017; data since 1789.',
    url: 'https://www.v-dem.net/publications/democracy-reports/',
    mapUrl: 'https://www.v-dem.net/data_analysis/MapGraph/',
  },
  {
    slug: 'freedom-in-the-world',
    topic: 'Democracy',
    title: 'Freedom in the World',
    author: 'Freedom House',
    description: 'Evaluates political rights and civil liberties across more than 200 countries and territories, categorizing each as Free, Partly Free, or Not Free. Data since 1973.',
    url: 'https://freedomhouse.org/report/freedom-world',
    mapUrl: 'https://freedomhouse.org/explore-the-map',
  },
]

/** Screenshot of the source's map, under public/. */
export const mapImage = (source) => `sources/${source.slug}.png`
