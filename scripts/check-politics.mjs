// pnpm check:politics [YYYY-MM-DD]: prints the political layer's report (what ships, drafts held
// for reviewers, the coverage audit, uncoded areas, stale cells). Not part of `pnpm test`: its result
// depends on the date. Exits 1 only on validation or compile errors, never on coverage gaps.
// Loads src/data/politics-report.ts through Vite (no server is started, no port is opened).
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const today = process.argv[2];
if (today !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error('Usage: pnpm check:politics [YYYY-MM-DD]');
  process.exit(2);
}

const server = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  cacheDir: 'node_modules/.vite-check', // never share a running dev server's cache
  server: { middlewareMode: true, hmr: false, ws: false },
});
let code = 0;
try {
  const { politicsReport } = await server.ssrLoadModule('/src/data/politics-report.ts');
  const report = politicsReport(today);
  console.log(report.text);
  code = report.errors.length ? 1 : 0;
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  await server.close();
}
process.exit(code);
