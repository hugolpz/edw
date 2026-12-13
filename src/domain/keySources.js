// Outside indexes and databases to monitor alongside the deaths of elites:
// corruption, attacks on journalists, and the state of democracy.
// Each card can show a screenshot of the source's world map, from
// public/sources/<slug>.png: the site does not frame foreign pages.

export const KEY_SOURCES = [
  {
    slug: 'corruption-perceptions-index',
    title: 'Corruption Perceptions Index (CPI)',
    author: 'Transparency International',
    description: 'Ranks over 180 countries and territories on a 0–100 scale based on perceived levels of public-sector corruption from expert and business surveys.',
    url: 'https://www.transparency.org/en/cpi/2025',
    mapUrl: 'https://www.transparency.org/en/cpi/2025',
  },
  {
    slug: 'political-corruption-index',
    title: 'Political Corruption Index',
    author: 'Varieties of Democracy (V-Dem) Institute',
    description: 'Tracks high-level bribery, embezzlement, and corruption across executive, legislative, judicial, and bureaucratic branches using country expert assessments.',
    url: 'https://www.v-dem.net/data_analysis/MapGraph/',
    mapUrl: 'https://ourworldindata.org/grapher/political-corruption-index',
  },
  {
    slug: 'cpj-database-attacks-on-the-press',
    title: 'Database of Attacks on the Press & Global Impunity Index',
    author: 'Committee to Protect Journalists (CPJ)',
    description: 'Tracks journalists and media workers killed, imprisoned, or missing worldwide by country and year, alongside unsolved murder rates.',
    url: 'https://cpj.org/data/killed/country/',
    mapUrl: 'https://cpj.org/data/killed/country/',
  },
  {
    slug: 'rsf-world-press-freedom-index',
    title: 'World Press Freedom Index & Press Freedom Barometer',
    author: 'Reporters Without Borders (RSF)',
    description: 'Ranks 180 countries and territories on press freedom and logs real-time and annual counts of killed, detained, missing, and hostage journalists.',
    url: 'https://rsf.org/en/index',
    mapUrl: 'https://reflex.rsf.org/en/map/2025',
  },
  {
    slug: 'unesco-observatory-killed-journalists',
    title: 'Observatory of Killed Journalists',
    author: 'UNESCO',
    description: 'Compiles official UN data on killed journalists and media workers since 1993 alongside judicial inquiry and impunity statuses by country.',
    url: 'https://www.unesco.org/en/safety-journalists/observatory',
    mapUrl: 'https://www.unesco.org/en/safety-journalists/observatory',
  },
  {
    slug: 'eiu-democracy-index',
    title: 'Democracy Index',
    author: 'Economist Intelligence Unit (EIU)',
    description: 'Scores 167 countries and territories from 0 to 10 across five categories and classifies them from full democracies to authoritarian regimes.',
    url: 'https://www.eiu.com/n/campaigns/democracy-index-2025/',
    mapUrl: 'https://ourworldindata.org/grapher/democracy-index-eiu',
  },
  {
    slug: 'v-dem-democracy-report',
    title: 'V-Dem Democracy Report',
    author: 'Varieties of Democracy (V-Dem) Institute',
    description: 'Annual report and dataset featuring hundreds of indicators measuring electoral, liberal, participatory, deliberative, and egalitarian democracy.',
    url: 'https://www.v-dem.net/publications/democracy-reports/',
    mapUrl: 'https://www.v-dem.net/data_analysis/MapGraph/',
  },
  {
    slug: 'freedom-in-the-world',
    title: 'Freedom in the World',
    author: 'Freedom House',
    description: 'Evaluates political rights and civil liberties across more than 200 countries and territories, categorizing each as Free, Partly Free, or Not Free.',
    url: 'https://freedomhouse.org/report/freedom-world',
    mapUrl: 'https://freedomhouse.org/explore-the-map',
  },
]

/** Screenshot of the source's map, under public/. */
export const mapImage = (source) => `sources/${source.slug}.png`
