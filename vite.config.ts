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

/**
 * Cloudflare Web Analytics (cookieless, no personal data). The site is registered in Cloudflare for
 * the live host; the token is public by design (it ships in every page). Added to production builds
 * only, and the loader runs only on the live host, so dev servers, `pnpm preview` and the smoke test
 * never send beacons. `spa: false` counts only real page loads: the game rewrites its URL on every
 * tick and view switch, and the beacon would otherwise count each rewrite as a page view.
 */
export const ANALYTICS_HOST = 'jacobbayer.dev';
export const ANALYTICS_TOKEN = '1938cc6b7a9345d9934e977026881bc4';

function webAnalytics(): Plugin {
  return {
    name: 'web-analytics',
    apply: 'build',
    transformIndexHtml() {
      const loader =
        `if (location.hostname === ${JSON.stringify(ANALYTICS_HOST)}) {` +
        `var s = document.createElement('script');` +
        `s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';` +
        `s.setAttribute('data-cf-beacon', ${JSON.stringify(JSON.stringify({ token: ANALYTICS_TOKEN, spa: false }))});` +
        `document.head.appendChild(s); }`;
      return [{ tag: 'script', children: loader, injectTo: 'body' }];
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [forbidDevFixtures(), webAnalytics()],
  build: {
    target: 'es2022',
  },
  test: {
    include: ['src/**/*.test.ts', 'feedback-worker/src/**/*.test.ts'],
    environment: 'node',
  },
});
