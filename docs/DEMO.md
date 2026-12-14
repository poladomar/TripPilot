# Demonstration database

Run the demo from the project directory in PowerShell. Use Node.js 24 and the dependencies in the lockfile.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run db:demo
$env:DATABASE_URL = 'file:./trippilot-coursework-demo.db'
npm.cmd run dev
```

Open [TripPilot](http://localhost:3000). Use `demo@trippilot.example` and `trippilot-demo-only` in the demonstration database. The example account contains a three-day Barcelona trip, two mapped stops, planned and actual expenses and a partially completed packing checklist. Example expenses and notes are labelled as demo data.

The script selects `prisma/trippilot-coursework-demo.db` independently of the current `DATABASE_URL`. It migrates the demo database and uses an idempotent seed. Changes made to an existing demo trip are kept when the seed runs again. Stop the demo server and remove the process-level `DATABASE_URL` override to return to the ordinary database configured in `.env`.

```powershell
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
```

For a production-mode demo, start a new PowerShell window in the project, set the same database override, run `npm.cmd run build` and `npm.cmd start`. Keep the origin consistent with `SITE_URL`. See [the defence script](DEFENCE.md) for a suggested presentation order.

## Reproduce the coursework figures

Use the production build and install Chromium. The capture script starts its own server on port 3118 and uses the separate demonstration database. It signs in, creates a trip, captures the browser screens and checks that the trip can be reopened and exported after a restart. It preserves any older demo trips. Outbound network access lets the browser load map tiles and the planner request public provider data.

```powershell
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run report:capture
npm.cmd run report:render
```

Rendering the report requires Python 3 on `PATH` and installed Times New Roman fonts. Set `TRIPPILOT_PYTHON` or `TRIPPILOT_BROWSER` to a custom executable if needed. The renderer reads `docs/COURSEWORK.md` and `docs/figures`, then produces both formats in `docs/`.
