# Day 1 traceability

| Task | Implementation or source | Verification |
| --- | --- | --- |
| T01 Knowledge base | [Repository instructions](../AGENTS.md) and existing specifications | Traceability and Day 1 report |
| T02 Native integration | [Manifest](../plugin/.codex-plugin/plugin.json), [hooks](../plugin/hooks/hooks.json), [canary handler](../plugin/hooks/canary.ts) | App Server reported four enabled and trusted plugin hooks. |
| T03 Live enforcement | [Native runner](../tests/live_canary.py) | AG-01 and AG-02. The isolated Codex CLI must authenticate first. |
| T04 Policy engine | Minimal canary rule | Full rule set gated on T03. |
| T05 Security and privacy | Canary evidence excludes input and result bodies. | [Hook contract checks](../tests/canary_contract.test.mjs). Full privacy checks gated on T03. |
| T06 Behavior monitoring | Canary lifecycle and call correlation | Full monitoring gated on T03. |
| T07 Incidents | [Resolution specification](RESOLUTION_WORKFLOW.md) | AG-11 pending. |
| T08 Telemetry | Ignored local canary evidence | Versioned production events gated on T03. |
| T09 Validation | [Acceptance definitions](TEST_CASES.md) | Direct tests and native registration checks are distinct from the live canary run. |
