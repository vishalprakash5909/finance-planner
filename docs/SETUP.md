# Setup guide: Finance Planner

## 1. Prerequisites
- Docker with Compose v2 (OrbStack on macOS recommended, or Docker Desktop), git.
- A data drive or folder; this guide calls it `<DRIVE>` (set `VOL1=<DRIVE>` in `.env`).
- On macOS use the real path (for example `/Volumes/Expansion`) in bind mounts, not a symlink alias that exists only on the host.

## Home-server layout

These apps are designed for a single always-on home server (Docker via OrbStack or Docker Desktop, Cloudflare tunnel in front). Each app lives at `<DRIVE>/apps/<port>-<name>/` and all its persistent data is bind-mounted from the drive (`${VOL1}` in `.env`). Ports bind to `127.0.0.1` only; the tunnel is the way in.

## 2. Get the code
```bash
git clone https://github.com/vishalprakash5909/finance-planner.git <DRIVE>/apps/8301-finance-planner
cd <DRIVE>/apps/8301-finance-planner
```

## 3. Install dependencies
`cd src && npm install` (Docker does this automatically on start). Build: `npm run build`.

## 4. Configure
```bash
cp .env.example .env
```
Edit `.env` (it is git-ignored). Settings: PORT, DATA_DIR, optional PLANNER_PIN (inject from a vault).

## 5. Database / state
No SQL database. Plan state is one `state.json` under `DATA_DIR` with automatic daily backups in `DATA_DIR/backups`. No migrations; the app upgrades the JSON shape on load.

Setup: Create the data folder and point `DATA_DIR` at it (compose bind-mounts `<drive>/databases/finance-planner`).

## 6. Run
```bash
docker compose up -d   # container runs npm install, npm run build, node server.js
docker compose ps
curl -s http://127.0.0.1:8301/health
```

## 7. Test
`cd src && npm test` (engine and profile tests), `npm run report` (per-profile table). See `TESTING.md`.

## 8. Put it on the internet (optional)
Bind stays on `127.0.0.1:8301`. Add a Cloudflare tunnel route to `http://localhost:8301` and protect it with Cloudflare Access (login) before sharing. Never publish a private app without a login in front.

## Troubleshooting
- `docker compose logs -f` for the app's output.
- Container restarts on a blank `.env` value: compare with `.env.example`.
- Port already in use: pick another port and update `PORT` plus the compose folder name.
