import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'congress-game-feedback',
    entrypoint: './src/index.ts',
    compatibilityDate: '2026-12-01',
    // Anonymous by design: no Workers Logs or traces, which would record request metadata.
    observability: { enabled: false, logs: { enabled: false, invocationLogs: false }, traces: { enabled: false } },
    logpush: false,
    workersDev: true,
    previewUrls: false,
    env: {
      DB: bindings.d1({ id: '76e9ebbf-b687-426b-899c-db08e67e1608', name: 'congress-game-feedback' }),
    },
  },
});
