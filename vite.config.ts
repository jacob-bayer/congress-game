import { defineConfig, type Plugin } from 'vitest/config';

/**
 * Fixtures must never ship: the 2010 dataset is NYT text, kept only as a dev/test fixture
 * (docs/03) and loaded behind `import.meta.env.DEV`; `*.fixture.json` files (the frozen
 * placeholder, the politics fixtures) are imported only by tests and by dev-only loaders
 * (src/data/politics-fixture.ts, for `?politics=fixture`). This plugin fails the build if any of
 * them sneaks into the bundle graph. src/data/dev-only.test.ts guards the pattern.
 */
export const DEV_ONLY_MODULES = /budget-2010|\.fixture\.json|politics-fixture\.ts/;

function forbidDevFixtures(): Plugin {
  const forbidden = DEV_ONLY_MODULES;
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

/** The public preview build (VITE_PREVIEW=1) asks search engines not to index it. Main builds are unchanged. */
function previewNoindex(): Plugin {
  let preview = false;
  return {
    name: 'preview-noindex',
    configResolved(config) {
      preview = config.env.VITE_PREVIEW === '1';
    },
    transformIndexHtml: () => (preview ? [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex' }, injectTo: 'head' }] : []),
  };
}

export default defineConfig({
  base: './',
  plugins: [forbidDevFixtures(), previewNoindex()],
  build: {
    target: 'es2022',
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
