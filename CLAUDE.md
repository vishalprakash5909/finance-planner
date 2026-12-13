# CLAUDE.md: Finance Planner

Guidance for Claude (or any AI/code assistant) working in this repo.

## What this is
Household financial planner web app: goals, projections, scenarios and charts, with a tested calculation engine.

## Stack and layout
Node 22 + Express-style `server.js`, React 18 + Tailwind built with esbuild, Chart.js, SheetJS (xlsx import/export).
- `compose.yaml` runs it (port 8301, bound to 127.0.0.1). `src/` holds the code. `docs/` holds guides (PDFs, plans).
- `.env.example` lists every setting; the real `.env` is git-ignored.

## Commands
- Run: `docker compose up -d   # container runs npm install, npm run build, node server.js`
- Health: `http://127.0.0.1:8301/health`
- Tests: `cd src && npm test` (engine and profile tests), `npm run report` (per-profile table). See `TESTING.md`.
- Install: `cd src && npm install` (Docker does this automatically on start). Build: `npm run build`.

## Data and database
No SQL database. Plan state is one `state.json` under `DATA_DIR` with automatic daily backups in `DATA_DIR/backups`. No migrations; the app upgrades the JSON shape on load.

## Rules (this repo is public or may become public)
1. Never commit secrets, tokens, `.env`, databases, dumps, media, personal documents, real emails or phone numbers. Use `example.com` placeholders.
2. Secrets are injected at runtime from a vault or the shell; never echo, log or hard-code them.
3. Keep ports bound to `127.0.0.1`; public access goes through a tunnel with a login (Cloudflare Access).
4. Docker bind mounts use the real drive path via `${VOL1}`.
5. When you change behaviour, update this file, `README.md`, `docs/SETUP.md` and `.env.example` in the same change.
6. Run a secret scan (for example `gitleaks git --staged`) before every commit.


## Vini bubble
Every page keeps the one-line `<script src="/__vini/vini.js" defer></script>` (served by the dashboard, port 8300, path-routed in infra/tunnel/routes.txt for direct hosts). Do not remove it or add CSP that blocks it (`script-src 'self'`, `connect-src 'self'` are enough). Scope and guide text for this app: monitoring/app-chat/vini/apps.json + guides/. Update the guide when features change.
