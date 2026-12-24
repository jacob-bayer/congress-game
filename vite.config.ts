import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Fixtures must never ship: the 2010 dataset is NYT text, kept only as a dev/test fixture
 * (docs/03) and loaded behind `import.meta.env.DEV`; `*.fixture.json` files (the frozen
 * placeholder) are imported only by tests. This plugin fails the build if either sneaks into the
 * bundle graph.
 */
function forbidDevFixtures(): Plugin {
  const forbidden = /budget-2010|\.fixture\.json/;
  return {
    name: 'forbid-dev-fixtures',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const file of Object.values(bundle)) {
        const ids = file.type === 'chunk' ? Object.keys(file.modules) : [file.fileName];
        const hit = ids.find((id) => forbidden.test(id)) ?? (forbidden.test(file.fileName) ? file.fileName : undefined);
        if (hit) this.error(`Dev-only fixture ended up in the production bundle: ${hit} (in ${file.fileName})`);
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [forbidDevFixtures()],
  build: {
    target: 'es2022',
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
