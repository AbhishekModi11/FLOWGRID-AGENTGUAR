# Flowgrid AgentGuard

Runtime governance, security enforcement and real-time observability for AI coding agents.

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
