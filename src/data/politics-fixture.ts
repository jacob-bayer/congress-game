/**
 * Dev-only (`?politics=fixture`): the placeholder dataset with the synthetic political layer, so the
 * politics view can be seen with shipped-looking stances (every record has two reviewers) before the
 * real records are reviewed. load.ts imports this module only behind `import.meta.env.DEV`, and
 * vite.config.ts fails the build if any `*.fixture.json` reaches the bundle.
 */
import rawPlaceholder from '../engine/placeholder.fixture.json';
import rawContent from '../engine/politics-content.fixture.json';
import rawPositions from '../engine/politics-positions.fixture.json';
import rawProcedure from '../engine/politics-procedure.fixture.json';
import rawSources from '../engine/politics-sources.fixture.json';
import devPositions from './politics-dev.fixture.json';
import { compilePolitics, indexDataset, parseDataset, type Dataset, type Politics, type PoliticsContent, type PoliticsFacts } from '../engine';

export function fixturePolitics(today?: string): { dataset: Dataset; politics: Politics } {
  const dataset = parseDataset(rawPlaceholder);
  const facts = {
    sources: rawSources.sources,
    context: rawSources.context,
    positions: { ...rawPositions, positions: [...rawPositions.positions, ...devPositions.positions] },
    procedure: rawProcedure,
  } as unknown as PoliticsFacts;
  const politics = compilePolitics(facts, rawContent as unknown as PoliticsContent, indexDataset(dataset), today ? { today } : {});
  return { dataset, politics };
}
