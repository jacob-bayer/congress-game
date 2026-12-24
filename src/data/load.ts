import { parseDataset, type Dataset } from '../engine';
import { shippedDataset } from './shipped';

export interface LoadedDataset {
  dataset: Dataset;
  /** Set when a dev-only dataset was loaded, so the page can say so. */
  devLabel?: string;
}

/**
 * Production always serves the 2026 dataset, compiled from data/facts and data/content. In dev, `?data=2010` loads the 2010 NYT fixture
 * instead. The branch sits behind `import.meta.env.DEV`, which Vite replaces with `false` in
 * production builds, so the fixture is dropped from the bundle (and vite.config.ts fails the build
 * if it ever isn't).
 */
export async function loadDataset(search: string = window.location.search): Promise<LoadedDataset> {
  const requested = new URLSearchParams(search).get('data');
  if (import.meta.env.DEV && requested === '2010') {
    const raw = (await import('./budget-2010.json')).default;
    return { dataset: parseDataset(raw), devLabel: 'Dev fixture: 2010 NYT data (not in production builds)' };
  }
  if (import.meta.env.DEV && requested && requested !== '2026') {
    console.warn(`Unknown dataset "${requested}"; loading 2026. Use ?data=2010 for the 2010 fixture.`);
  }
  return { dataset: shippedDataset() };
}
