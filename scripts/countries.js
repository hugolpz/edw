// Data commands for countries. Run through npm (see README):
//   npm run add-country -- Q20 Europe add a country to countries.json (region optional, groups the picker)
//   npm run fetch-country -- Q20      add it if needed, download what is missing
//   npm run refresh-country -- Q20    download that country's people again
//   npm run refresh-countries         download everything again
//   npm run fetch-countries           download only what is missing, rebuild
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
  fetch: async (input, region) => {
    await addCountry(input, region)
    await buildDataset()
  },
  refresh: refreshCountry,
  'refresh-all': async () => {
    await dropAllCache()
    console.log('Dropped the whole cache.')
    await buildDataset()
  },
  build: buildDataset,
}

const [command, argument, region] = process.argv.slice(2)
const run = COMMANDS[command]
if (!run || (['add', 'fetch', 'refresh'].includes(command) && !argument)) {
  console.error('Usage: node scripts/countries.js add|fetch <QID> [region]  or  refresh <QID>  or  refresh-all|build')
  process.exit(1)
}
try {
  await run(argument, region)
} catch (error) {
  console.error(`Error: ${error.message}`)
  process.exit(1)
}
