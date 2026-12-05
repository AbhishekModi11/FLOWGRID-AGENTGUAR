# Flowgrid AgentGuard

Runtime governance, security enforcement and real-time observability for AI coding agents.

On Windows, run `.\deployment\flowgrid.ps1 Start`, then use the selected installation's setup command in Agent Lab. The [shortest local setup](docs/AGENT_LAB_USER_GUIDE.md#shortest-windows-setup) covers first connection, reconnection and local task confirmation.

Use [Agent Lab](docs/AGENT_LAB_USER_GUIDE.md) to prepare tasks and explicitly start reviewed Codex sessions from the local terminal.

## Project Information

- Organization: Flowgrid
- Development: Internship Product Development
- Duration: 3-Day MVP
- Status: Initial Development

## Core Capabilities

- Agent harness integration
- Runtime policy enforcement
- Sensitive data protection
- Real-time agent monitoring
- Incident investigation and resolution
- Centralized governance dashboard

Project by Flowgrid.

## Day 1 native canary

From the repository root in PowerShell, prepare the isolated marketplace. Repeat preparation and trust review after plugin updates. Use Node.js 24.19.0, Python 3, and Codex CLI 0.172.0.

```powershell
python tests/live_canary.py prepare
python tests/live_canary.py status
python tests/live_canary.py trust
python tests/live_canary.py status
```

The trust command checks installed files against the repository and records the exact hook fingerprints in the isolated home. For interactive installations, review the definitions with `/hooks` and activate the plugin only in the intended scope.

In a dedicated PowerShell window, check authentication for the isolated home and run the canary. Run device sign-in only if the status check reports that authentication is required.

```powershell
$env:CODEX_HOME = Join-Path (Get-Location) 'tests/.day1-live/codex-home'
codex login status
python tests/live_canary.py run
```

The canary uses the native `:workspace` permissions profile and MXC on Windows. It checks an allowed edit, an AgentGuard denial, and a same-target control with plugin hooks disabled. The ignored run directory contains sanitized events, incidents, and synthetic file hashes. Device sign-in uses `codex login --device-auth` in the isolated home.

## Run AgentGuard in an authorized workspace

In the shell that starts the reviewed plugin, set `FLOWGRID_WORKSPACE_ROOT` to the absolute authorized root. The hook uses its installed default policy unless `FLOWGRID_POLICY_PATH` points to an absolute, operator-controlled JSON policy. Set `FLOWGRID_STATE_DIR` to an absolute private state directory if you need to override Codex's plugin data location. Keep policy and state outside the agent's writable roots, and restrict their Windows ACLs to the operator and hook identity. Set native sandbox restrictions independently of the plugin.

AgentGuard denies opaque or unknown actions by default. Its supported shell grammar is a small set of literal PowerShell commands. Read [coverage and limits](docs/DAY_1_REPORT.md) before activating it.

## Development checks

```powershell
npm --prefix plugin ci --ignore-scripts
npm --prefix plugin run lint
npm --prefix plugin run typecheck
npm --prefix plugin run build
npm --prefix plugin test
```

To remove the isolated installation, confirm that `CODEX_HOME` points to the fixture and run:

```powershell
codex plugin remove flowgrid-agentguard@flowgrid-test
codex plugin marketplace remove flowgrid-test
codex logout
```

See the [project requirements](docs/PRODUCT_REQUIREMENTS.md), [security architecture](docs/SECURITY_ARCHITECTURE.md), [traceability matrix](docs/TRACEABILITY.md), and [Day 1 report](docs/DAY_1_REPORT.md).

## Phase 2A backend

From the repository root in PowerShell:

```powershell
Set-Location backend
python -m venv .venv
.venv/Scripts/python -m pip install --only-binary=:all: --cache-dir .cache/pip -r requirements.lock
Copy-Item .env.example .env
```

Edit the ignored `.env` with the direct endpoint of an authorized Neon database. Use a PostgreSQL URL with `sslmode=verify-full`. Set `MIGRATION_DATABASE_URL` if migrations use a different role or direct endpoint. An isolated local database can use a loopback URL with `sslmode=disable`.

```powershell
.venv/Scripts/alembic upgrade head
.venv/Scripts/alembic check
$setupResult = & .venv/Scripts/python -m app.admin bootstrap
.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

`$setupResult` contains the workspace ID and dashboard credential. Transfer the credential to the authorized secret store without printing the variable, then remove the variable. Register an agent using the dashboard credential and workspace ID, and store the returned installation credential separately. Start the uploader in a separate shell from the same backend directory with `FLOWGRID_API_URL`, `FLOWGRID_AGENT_TOKEN`, and `FLOWGRID_STATE_DIR` set. Start it with `.venv/Scripts/python -m app.uploader`. Keep these variables out of the Codex hook process and shell history. Set `FLOWGRID_APPROVED_POLICY_SHA256` and `FLOWGRID_POLICY_PATH` only when approving a specific policy digest for activation.

OpenAPI is available at `/openapi.json` and `/docs`. See the [API contract](docs/API_CONTRACT.md), [SSE protocol](docs/REALTIME_PROTOCOL.md), and [Phase 2A report](docs/DAY_2_BACKEND_REPORT.md).

## Phase 2B dashboard

Start the authorized backend on loopback and provision a workspace using the previous section. In a separate PowerShell window from the repository root:

```powershell
Set-Location frontend
npm ci --cache ../backend/.cache/npm
Copy-Item .env.example .env.local
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

Open http://127.0.0.1:3000 and sign in with the workspace ID and dashboard credential. Keep `FLOWGRID_BACKEND_URL` and `FLOWGRID_DASHBOARD_ORIGIN` server-side. Use HTTPS for remote environments. Run the agent uploader separately to see authenticated native activity.

For verification run `npm run lint`, `npm run typecheck`, and `npm test`. The Playwright integration expects an authorized disposable `DATABASE_URL`, `FLOWGRID_TEST_DATABASE=1`, and `FLOWGRID_NATIVE_RUN` pointing to a fresh successful `tests/live_canary.py run` directory. With local ports 3000 and 8000 free, run `npm run test:e2e`. The default browser is installed Microsoft Edge. Set `FLOWGRID_TEST_BROWSER=chrome` to use Chrome instead.

See [frontend architecture](docs/FRONTEND_ARCHITECTURE.md), [integration](docs/FRONTEND_API_INTEGRATION.md), and the [Phase 2B report](docs/DAY_2_FRONTEND_REPORT.md).

## Local Windows integration

After preparing the backend and building the frontend, run `.\deployment\flowgrid.ps1 Start` from the repository root. It checks the configured PostgreSQL database, applies migrations and starts the loopback dashboard. Use the [demo guide](docs/DEMO_GUIDE.md) to exercise native canaries, attach an uploader or stop the owned services.
