/**
 * The dataset is loaded at runtime from data/elites.json (written by the
 * data commands into public/, or straight into the deployed site), so the
 * data can be refreshed without rebuilding the app.
 */
import { useCountryList } from './domain/countries.js'

let dataset = null

export async function loadDataset() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/elites.json`)
  if (!response.ok) throw new Error(`Could not load data/elites.json (HTTP ${response.status}). Run npm run fetch-countries.`)
  dataset = await response.json()
  if (dataset.countries) useCountryList(dataset.countries)
  return dataset
}

export function getDataset() {
  if (!dataset) throw new Error('Dataset not loaded: call loadDataset() before creating the store.')
  return dataset
}
