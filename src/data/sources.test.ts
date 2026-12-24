/**
 * Sources (docs/05, "Sources" row): every citation points at the manifest, and local copies of
 * source documents are the files the manifest describes.
 */
import { describe, expect, it } from 'vitest';
import manifestRaw from '../../data/sources/manifest.json';
import { validateManifest, type Manifest } from '../engine';
import { crypto, fs, repoRoot } from '../test-support/node';
import { content, facts } from './shipped';

const manifest = manifestRaw as Manifest;

describe('source manifest', () => {
  it('is valid', () => {
    expect(validateManifest(manifestRaw)).toEqual([]);
  });

  // Source files aren't committed (they live in .scratches/). Check the ones that are present.
  const files = manifest.sources.filter((s) => s.filename);
  it.each(files.map((s) => [s.id, s] as const))('%s: the local copy matches its sha256 (when present)', (_id, source) => {
    const path = new URL(`.scratches/${source.filename}`, repoRoot);
    if (!fs.existsSync(path)) return;
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
    expect(hash).toBe(source.sha256);
  });

  // validateFacts and compileDataset reject unknown source ids; this lists the ones in use.
  it('every source id cited by facts and content is in the manifest', () => {
    const known = new Set(manifest.sources.map((s) => s.id));
    const cited = [
      facts.baseline.deficit.source,
      facts.baseline.gdp.source,
      ...facts.baseline.adjustments.map((a) => a.source),
      ...Object.values(facts.options.options).map((o) => o.source),
      ...facts.context.claims.map((c) => c.source),
    ].map((s) => s.sourceId);
    const footer = content.sources.map((s) => s.sourceId);
    expect([...new Set([...cited, ...footer])].filter((id) => !known.has(id))).toEqual([]);
  });

  // The page lists sources once, in the footer, so the footer must name every source behind an
  // option. A file entry (a spreadsheet, a PDF) counts as its page via `partOf`.
  it('the footer lists every source the options use', () => {
    const byId = new Map(manifest.sources.map((s) => [s.id, s]));
    const page = (id: string) => byId.get(id)?.partOf ?? id;
    const used = new Set(content.options.map((o) => page(facts.options.options[o.factId]!.source.sourceId)));
    const listed = new Set(content.sources.map((s) => page(s.sourceId)));
    expect([...used].filter((id) => !listed.has(id)).map((id) => `add "${id}" to the footer sources in game-2026.json`)).toEqual([]);
  });
});
