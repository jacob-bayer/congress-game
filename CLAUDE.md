# Fix the Budget (congress-game)

An interactive web game, an update of the NYT's 2010 "You Fix the Budget" puzzle. The player closes the federal deficit gap in FY2030 and FY2036 by choosing spending cuts and tax increases. Vite + TypeScript (vanilla DOM, no framework), pnpm, Vitest.

## Commands
- `pnpm dev`: dev server. `?data=2010` loads the original NYT puzzle (dev only).
- `pnpm test`: all guards and unit tests. `pnpm typecheck` / `pnpm build` / `pnpm preview`.
- `pnpm smoke`: headless-Chrome smoke test (installed Chrome via playwright-core, no browser downloads). Run it before committing UI changes.

## Where things live (full spec: `docs/05-architecture.md`)
- `data/sources/manifest.json`: every source document (URL, Wayback `id_` link, SHA-256).
- `data/facts/`: numbers and dated claims, each with a source ref and `confidence`. **The source of truth for every number.**
- `data/content/`: wording, sections, groups, overlaps, the target rule, and `shipped-ids.json` / `retired-ids.json`.
- `src/engine/`: pure game rules plus `compileDataset(facts, content)`. Tested on fixtures, not real data.
- `src/ui/`: rendering. It may import **only** `src/engine/index.ts`, and a test enforces that.
- `src/data/`: the loader, `shipped.ts` (compiles the shipped dataset) and the data guard tests.
- `feedback-worker/`: the Cloudflare Worker (D1) behind the Feedback button; its own pnpm project, deployed with `cf`. `src/net/feedback.ts` holds the endpoint and the fetch; `main.ts` injects it into the UI.
- Traffic: Cloudflare Web Analytics (cookieless), injected into production builds by the `webAnalytics` plugin in `vite.config.ts`; it loads only on the live host. View it in the Cloudflare dashboard under Web Analytics.
- `scripts/`: `smoke.mjs`, and `extract-cbo.py`, which re-extracts the CBO series from the xlsx in `.scratches/` and diffs them against `data/facts/options.json`.
- Docs:
  - `01`: the original puzzle
  - `02`: fiscal research
  - `03`: design decisions (**they win over 01**)
  - `04`: content and CBO verification log
  - `05`: architecture
  - `docs/politics/`: political-layer brainstorm

## Rules
- **Never invent numbers.** Every figure needs a published source. Mark anything that isn't a direct CBO year value with `confidence` and `method`.
- **cbo.gov blocks automated fetches.** Don't spoof user agents. Use the Internet Archive (`archive.org/wayback/available?url=…`, then the `…/web/<ts>id_/<url>` link) or ask the user. Downloaded source files go in `.scratches/` (globally gitignored). Read xlsx with `uv run --with openpyxl python -I`.
- **Share-link ids are a public contract.** Never reuse or rename an id. A new id goes in `shipped-ids.json` (append-only). Removing an option means adding its id to `retired-ids.json`.
- **Feasibility rule (from the original):** a spending-only plan and a tax-only plan must each close both target years. A test enforces it. If verified numbers break it, report the shortfall. Don't fudge.
- **Combining rule:** CBO alternatives that change different parameters may be combined. Different levels of the same parameter are choose-one-or-none.
- **Neutrality:**
  - Descriptions are balanced ("supporters say / opponents say") and both parties get the same treatment.
  - Political content describes what each side needs, not who blocks.
  - Never editorialize.
- **Framing must stay accurate:** funding runs out March 19, 2027. Shutdowns are averted by appropriations or a continuing resolution (CR), not reconciliation. Dated claims live in `data/facts/context.json` with `asOf`.
- **NYT material:** the repo is public, so it holds no NYT text. `src/data/budget-2010.json` is a numbers-only, dev-only fixture (neutral labels), kept out of production builds by a build guard. The full 2010 reference spec (`docs/01`) is kept locally in `.scratches/nyt-reference/`, untracked. Never commit NYT wording.
- **Live preview:** the user often watches from an iPad over Tailscale, via a dev server bound to `100.89.234.33:5173`. If that server is running, don't stop or restart it, and keep the page working while you edit; test on another port. Give the user IP URLs, not the MagicDNS name (Vite's allowed-hosts check).
- Scratch scripts and screenshots go in `.work/` (gitignored).
- Commit only when asked. Run `pnpm test`, `pnpm typecheck`, `pnpm build` and `pnpm smoke` first.
