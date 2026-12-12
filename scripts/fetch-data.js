// Download what is missing from the cache and rebuild the dataset.
// Same as `npm run fetch-countries`. See README for all data commands.
import { buildDataset } from './lib/pipeline.js'

await buildDataset()
