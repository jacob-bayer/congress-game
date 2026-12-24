/**
 * UI import boundary (docs/05, "UI import boundary" row). Everything in src/ui/ reaches data and
 * game logic only through the engine's public API, src/engine/index.ts. No JSON, nothing from
 * src/data/ or data/, no engine internals. Then UI redesigns can't break data or engine, and data
 * edits can't break the UI's imports.
 */
import { describe, expect, it } from 'vitest';
import { fs } from './test-support/node';

const SRC = new URL('./', import.meta.url);
const ROOT = new URL('../', SRC);

/** Every module specifier in a file: static imports and re-exports, side-effect imports, import(). */
export function importSpecifiers(source: string): string[] {
  const specs: string[] = [];
  const patterns = [
    /\b(?:import|export)\s+(?:type\s+)?[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) for (const m of source.matchAll(pattern)) specs.push(m[1]!);
  return specs;
}

/** Why an import from a UI file breaks the boundary, or null if it's allowed. */
export function boundaryViolation(spec: string, fromFile: URL): string | null {
  const bare = spec.split('?')[0]!;
  if (/\.json$/i.test(bare) || /[?&]raw\b/.test(spec)) return 'imports a data file';
  if (!bare.startsWith('.') && !bare.startsWith('/')) return null; // a package, e.g. vitest
  const target = new URL(bare, fromFile).href;
  const under = (dir: string) => target.startsWith(new URL(dir, ROOT).href);
  if (under('src/data/') || target === new URL('src/data', ROOT).href) return 'imports from src/data';
  if (under('data/')) return 'imports from data/';
  if (under('src/engine/') || target === new URL('src/engine', ROOT).href) {
    const engineIndex = ['src/engine', 'src/engine/', 'src/engine/index', 'src/engine/index.ts', 'src/engine/index.js'].map((p) => new URL(p, ROOT).href);
    return engineIndex.includes(target) ? null : 'imports an engine internal; use src/engine/index.ts';
  }
  if (!under('src/ui/')) return 'imports from outside src/ui and the engine API';
  return null;
}

describe('UI import boundary', () => {
  const uiDir = new URL('ui/', SRC);
  const files = fs
    .readdirSync(uiDir, { recursive: true })
    .filter((f) => /\.(ts|tsx|js|mjs)$/.test(f))
    .map((f) => new URL(f, uiDir));

  it('finds the UI files', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it('src/ui/** imports only the engine API and other UI modules', () => {
    const violations = files.flatMap((file) =>
      importSpecifiers(fs.readFileSync(file, 'utf8'))
        .map((spec) => [spec, boundaryViolation(spec, file)] as const)
        .filter(([, why]) => why)
        .map(([spec, why]) => `${file.href.replace(ROOT.href, '')}: '${spec}' ${why}`),
    );
    expect(violations).toEqual([]);
  });

  describe('the check itself', () => {
    const from = new URL('ui/app.ts', SRC);
    it.each([
      ['../engine', null],
      ['../engine/index', null],
      ['../engine/index.ts', null],
      ['./dom', null],
      ['vitest', null],
      ['../engine/engine', 'imports an engine internal; use src/engine/index.ts'],
      ['../engine/compile.ts', 'imports an engine internal; use src/engine/index.ts'],
      ['../data/load', 'imports from src/data'],
      ['../data/budget-2026.json', 'imports a data file'],
      ['../../data/facts/options.json', 'imports a data file'],
      ['../../data/content/schema', 'imports from data/'],
      ['../styles.css?raw', 'imports a data file'],
      ['../main', 'imports from outside src/ui and the engine API'],
    ])('%s → %s', (spec, expected) => {
      expect(boundaryViolation(spec, from)).toBe(expected);
    });

    it('sees every kind of import', () => {
      const source = [
        `import { a } from '../engine/engine';`,
        `import type { B } from "../engine";`,
        `export * from '../data/x';`,
        `export { c } from './c';`,
        `import './side-effect';`,
        `const d = await import('../../data/facts/options.json');`,
        `import {\n  e,\n  f,\n} from '../engine/hash';`,
      ].join('\n');
      expect(importSpecifiers(source).sort()).toEqual(
        ['../engine/engine', '../engine', '../data/x', './c', './side-effect', '../../data/facts/options.json', '../engine/hash'].sort(),
      );
    });
  });
});
