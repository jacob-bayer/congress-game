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

/** The player's local date as YYYY-MM-DD (toISOString is UTC, already tomorrow by evening in US time zones). */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** The shipped political layer for the 2026 dataset. A bad politics file never takes the game down: it logs and the view is left out. */
function loadPolitics(dataset: Dataset, includeDrafts = false): Politics | undefined {
  try {
    return shippedPolitics(indexDataset(dataset), { today: today(), includeDrafts }) ?? undefined;
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

/**
 * Production always serves the 2026 dataset, compiled from data/facts and data/content. In dev, `?data=2010` loads the 2010 NYT fixture
 * instead, and `?politics=` swaps the political layer:
 * - `?politics=fixture`: the placeholder dataset with the synthetic politics fixtures (every record reviewed, so stances look shipped);
 * - `?politics=drafts`: the real data with the one-reviewer draft records included as if they shipped.
 * Each branch sits behind `import.meta.env.DEV`, which Vite replaces with `false` in
 * production builds, so the fixture is dropped from the bundle (and vite.config.ts fails the build
 * if it ever isn't).
 */
/** Set on the public preview build only (VITE_PREVIEW=1, see .github/workflows/pages.yml on main). */
const PREVIEW_LABEL = import.meta.env.VITE_PREVIEW === '1' ? 'Preview: the \u201cCould it pass?\u201d view is in testing' : undefined;

export async function loadDataset(search: string = window.location.search): Promise<LoadedDataset> {
  const loaded = await loadAny(search);
  return PREVIEW_LABEL && !loaded.devLabel ? { ...loaded, devLabel: PREVIEW_LABEL } : loaded;
}

async function loadAny(search: string): Promise<LoadedDataset> {
  const params = new URLSearchParams(search);
  const requested = params.get('data');
  const politicsMode = params.get('politics');
  if (import.meta.env.DEV && politicsMode === 'fixture') {
    const { fixturePolitics } = await import('./politics-fixture');
    return { ...fixturePolitics(today()), devLabel: 'Dev fixture: synthetic politics on the placeholder dataset (not in production builds)' };
  }
  if (import.meta.env.DEV && requested === '2010') {
    const raw = (await import('./budget-2010.json')).default;
    return { dataset: parseDataset(raw), devLabel: 'Dev fixture: 2010 NYT data (not in production builds)' };
  }
  if (import.meta.env.DEV && requested && requested !== '2026') {
    console.warn(`Unknown dataset "${requested}"; loading 2026. Use ?data=2010 for the 2010 fixture.`);
  }
  const dataset = shippedDataset();
  if (import.meta.env.DEV && politicsMode === 'drafts') {
    const politics = loadPolitics(dataset, true);
    return { dataset, devLabel: 'Dev: draft positions shown as if reviewed (not in production builds)', ...(politics ? { politics } : {}) };
  }
  if (import.meta.env.DEV && politicsMode) console.warn(`Unknown politics mode "${politicsMode}". Use ?politics=fixture or ?politics=drafts.`);
  const politics = loadPolitics(dataset);
  return politics ? { dataset, politics } : { dataset };
}
