# Day 1 traceability

| Task | Implementation | Verification evidence |
| --- | --- | --- |
| T01 Knowledge base | [Repository instructions](../AGENTS.md), [requirements](PRODUCT_REQUIREMENTS.md), [report](DAY_1_REPORT.md) | Existing design and specifications preserved. |
| T02 Native integration | [Plugin manifest](../plugin/.codex-plugin/plugin.json), [hook definitions](../plugin/hooks/runtime.json), [Codex adapter](../plugin/hooks/runtime.ts) | Six trusted registrations. Native start, pre-tool, post-tool, end, and model telemetry observed in the live gate. Permission input tested directly. |
| T03 Live enforcement | [Canary runner](../tests/live_canary.py) | Allowed edit, denied protected edit, and same-target native sandbox control. File hashes and correlated IDs in the report. |
| T04 Policies | [Engine](../plugin/hooks/policy.ts), [defaults](../plugin/policy/default.json) | Policy validation, deny precedence, shell grammar, sensitive paths, boundaries, junctions, and tool authorization. |
| T05 Privacy | [Codex adapter](../plugin/hooks/runtime.ts), [store](../plugin/hooks/store.ts) | Synthetic secrets omitted. Strict event field allowlist and hashed identifiers checked directly. |
| T06 Monitoring | [Codex adapter](../plugin/hooks/runtime.ts), [store](../plugin/hooks/store.ts) | Concurrent sessions, equivalent repeats, duplicate handling, budget decision, and observed live model usage. |
| T07 Incidents | [Workflow](../plugin/hooks/incidents.ts), [store](../plugin/hooks/store.ts) | Native denial generated an incident. Direct tests cover ordered, persistent evidence-backed transitions and escalation. |
| T08 Telemetry | [Event schema and writer](../plugin/hooks/store.ts) | Production native events and direct writer failure injection. No external event transmission. |
| T09 Validation | [Direct tests](../tests/production.test.mjs), [baseline contract cases](../tests/canary_contract.test.mjs), [native gate](../tests/live_canary.py) | Test counts, performance, and remaining native gaps in the report. |
