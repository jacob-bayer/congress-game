# Feedback Worker

A small Cloudflare Worker that stores anonymous feedback from the game's Feedback button in a D1
database.

- **Endpoint:** `https://congress-game-feedback.jacobbayer.workers.dev` (the game's default, in
  `src/net/feedback.ts`; set `VITE_FEEDBACK_URL` to override it, or to an empty string to hide the button).
- **Request:** `POST` JSON `{ "message": "...", "page": "#s=..." }`. `page` (the plan link's hash) is optional.
- **Stored:** `id`, `created_at` (UTC ISO timestamp), `message`, `page`. Nothing else: no IP address,
  user agent, cookies or headers. Workers Logs, traces and Logpush are off in `cloudflare.config.ts`.
- **Limits** (`src/validate.ts`, tested by `src/validate.test.ts` and `src/index.test.ts` in the game's
  `pnpm test`): the message is trimmed, must not be empty and is at most 2000 characters; `page` is cut
  to 500; bodies over 16 kB are refused, and one sent without a Content-Length is read only up to that
  cap; other fields are ignored. A filled-in `website` field (a hidden honeypot) gets a normal
  `200` and is not stored. Requests are accepted only from `https://jacobbayer.dev` (the live site), `https://jacob-bayer.github.io` and dev
  servers on `localhost`, `127.0.0.1` and `100.89.234.33` (any port); anything else gets `403`.

## Read the feedback

From this directory:

```sh
cf d1 query 76e9ebbf-b687-426b-899c-db08e67e1608 --sql "SELECT created_at, page, message FROM feedback ORDER BY id DESC LIMIT 100" | jq -r '.[0].results[] | "\(.created_at)  \(.page // "-")\n  \(.message)\n"'
```

Drop the `| jq ...` part for raw JSON.

## Deploy and change

Uses the `cf` CLI (`cloudflare.config.ts`); this directory is its own pnpm project, separate from the game.

```sh
pnpm install
cf deploy                      # build and deploy the Worker
cf dev                         # run it locally
cf d1 migrations apply 76e9ebbf-b687-426b-899c-db08e67e1608 --dir migrations   # after adding a migration
```

The database `congress-game-feedback` was created with `cf d1 create --name congress-game-feedback`; its
schema is `migrations/0001_feedback.sql`. If you change the allowed origins (e.g. a custom domain for the
game), edit `ALLOWED_ORIGINS` in `src/validate.ts` and redeploy.
