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

From the repository root in PowerShell, prepare the isolated marketplace once. Use Node.js 24, Python 3, and Codex CLI 0.172.0.

```powershell
python tests/live_canary.py prepare
python tests/live_canary.py status
python tests/live_canary.py trust
python tests/live_canary.py status
```

The trust command checks installed files against the repository and records the exact hook fingerprints in the isolated home. For interactive installations, review the definitions with `/hooks` and activate the plugin only in the intended scope.

In a dedicated PowerShell window, authenticate the isolated home and run the canary.

```powershell
$env:CODEX_HOME = Join-Path (Get-Location) 'tests/.day1-live/codex-home'
codex login --device-auth
python tests/live_canary.py run
```

The canary keeps the native workspace-write sandbox active. It checks an allowed edit, an AgentGuard denial, and a same-target control with plugin hooks disabled. The evidence contains synthetic file hashes, hashed correlation identifiers, and decisions.

To remove the isolated installation, confirm that `CODEX_HOME` points to the fixture and run:

```powershell
codex plugin remove flowgrid-agentguard@flowgrid-test
codex plugin marketplace remove flowgrid-test
codex logout
```

See the [project requirements](docs/PRODUCT_REQUIREMENTS.md), [security architecture](docs/SECURITY_ARCHITECTURE.md), [traceability matrix](docs/TRACEABILITY.md), and [Day 1 report](docs/DAY_1_REPORT.md).
