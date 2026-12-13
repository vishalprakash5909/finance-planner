# Finance Planner

Household financial planner web app: goals, projections, scenarios and charts, with a tested calculation engine.

- **Port:** 8301 (localhost only) &nbsp; **Health:** `http://127.0.0.1:8301/health`
- **Stack:** Node 22 + Express-style `server.js`, React 18 + Tailwind built with esbuild, Chart.js, SheetJS (xlsx import/export).

## Quick start

```bash
git clone https://github.com/vishalprakash5909/finance-planner.git <DRIVE>/apps/8301-finance-planner
cd <DRIVE>/apps/8301-finance-planner
cp .env.example .env      # fill the placeholders (no secrets in this file)
docker compose up -d   # container runs npm install, npm run build, node server.js
```

Full steps, dependencies and database setup: [docs/SETUP.md](docs/SETUP.md).

## Configuration

PORT, DATA_DIR, optional PLANNER_PIN (inject from a vault).

Secrets are never stored in this repository. Inject them at start time from a vault or your shell environment.

## Database

No SQL database. Plan state is one `state.json` under `DATA_DIR` with automatic daily backups in `DATA_DIR/backups`. No migrations; the app upgrades the JSON shape on load.

## Tests

`cd src && npm test` (engine and profile tests), `npm run report` (per-profile table). See `TESTING.md`.

## Using this repo with Claude

Open the folder in Claude Code. [CLAUDE.md](CLAUDE.md) tells it how the app is built, how to run and test it, and what it must never commit.

Detailed guide PDF(s) are in [`docs/`](docs/).



## Vini chat bubble
The page loads the shared Vini widget with one line (`<script src="/__vini/vini.js" defer></script>`). It shows a round chat button (bottom-left) for signed-in people and answers with a local model; the widget, the `/__vini/*` endpoints and the access rules live in the home dashboard (apps/8300-dashboard/src/vini). Nothing to configure in this app.
