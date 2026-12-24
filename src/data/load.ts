import { indexDataset, parseDataset, type Dataset, type Politics } from '../engine';
import { shippedPolitics } from './politics';
import { shippedDataset } from './shipped';

export interface LoadedDataset {
  dataset: Dataset;
  /** Set when a dev-only dataset was loaded, so the page can say so. */
  devLabel?: string;
  /** The political layer, when its facts exist and compile. Without it the page offers no "Could it pass?" view. */
  politics?: Politics;
}

const today = () => new Date().toISOString().slice(0, 10);

/** The shipped political layer for the 2026 dataset. A bad politics file never takes the game down: it logs and the view is left out. */
function loadPolitics(dataset: Dataset): Politics | undefined {
  try {
    return shippedPolitics(indexDataset(dataset), { today: today() }) ?? undefined;
  } catch (error) {
    console.error(error);
    return undefined;
  }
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
  const dataset = shippedDataset();
  const politics = loadPolitics(dataset);
  return politics ? { dataset, politics } : { dataset };
}
