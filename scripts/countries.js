// Data commands (see README, "Data commands"):
//   npm run data:add -- Q20 [region]  add a country in the countries.json listing; no download
//   npm run data:sync                 download newly added countries and missing files
//   npm run data:refresh -- Q20       force download for one country, then synch
//   npm run data:reset                force download for every countries (~30 min)
//
// Cache (data/raw/): one file per country × occupation group, one per former
// state × group × year range, and causes.json (one entry per cause item).
// "Missing" = no file yet: a newly listed country, a query edited since (file
// names hash the query text), a failed year range, a cause never seen.

import { normalizeQid, parseCountryLookup, withCountry, lookupQuery } from './lib/admin.js'
import { readCountries, writeCountries, runWithRetry, buildDataset, dropCountryCache, dropAllCache } from './lib/pipeline.js'

/** Add a country from Wikidata if it is not in countries.json yet. */
async function addCountry(input, region = 'Other') {
  const qid = normalizeQid(input)
  const list = await readCountries()
  const known = list.find((c) => c.qid === qid)
  if (known) {
    console.log(`${known.name} (${qid}) is already in the system.`)
    return known
  }
  const entry = { ...parseCountryLookup(await runWithRetry(lookupQuery(qid), `lookup ${qid}`), qid), region }
  await writeCountries(withCountry(list, entry))
  console.log(`Added ${entry.name} (${qid}, ISO ${entry.iso}) to src/domain/countries.json.`)
  return entry
}

async function refreshCountry(input) {
  const { qid, name } = await addCountry(input)
  const dropped = await dropCountryCache(qid)
  console.log(`Dropped ${dropped} cached queries for ${name}.`)
  await buildDataset()
}

const COMMANDS = {
  add: addCountry,
  sync: buildDataset,
  refresh: refreshCountry,
  reset: async () => {
    await dropAllCache()
    console.log('Dropped the whole cache.')
    await buildDataset()
  },
}

const [command, argument, region] = process.argv.slice(2)
const run = COMMANDS[command]
if (!run || (['add', 'refresh'].includes(command) && !argument)) {
  console.error(`Usage: node scripts/countries.js <command>
  add <QID> [region]  list a country; no download
  sync                download missing cache files, write the dataset
  refresh <QID>       re-download one country, then sync
  reset               re-download everything`)
  process.exit(1)
}
try {
  await run(argument, region)
} catch (error) {
  console.error(`Error: ${error.message}`)
  process.exit(1)
}
