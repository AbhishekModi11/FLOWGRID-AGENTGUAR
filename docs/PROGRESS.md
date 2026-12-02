# Project progress

## 2026-12-02

- Confirmed the isolated Codex login and reproduced the native read-only patch rejection after AgentGuard allowed the call.
- Verified that explicit MXC with the fixture working root and `:workspace` permissions enables the native gate. The ordinary edit ran, the protected file's hash stayed unchanged after AgentGuard denied the edit, and the same synthetic target changed in the sandbox-only control.
- Implemented the local policy engine, session counters, versioned telemetry, and incident workflow foundation. The production plugin produced an incident and model token usage during native verification. See the [Day 1 report](DAY_1_REPORT.md).
- Passed 26 automated tests, TypeScript checks and build, and the isolated native crash test. The crash test demonstrated fail-open behavior for an otherwise allowed patch.

## 2026-12-01

- Phase 00 reviewed. Installed tooling and documented Codex contracts are captured in [Technical preflight](TECHNICAL_PREFLIGHT.md).
- Phase 01 knowledge base and repository instructions are complete. The dashboard reference is present at `references/dashboard-reference.webp`.
- Preflight and knowledge base completed. The initial canary checkpoint is `27e0718`.

## Active blockers and gates

| Item | Effect |
| --- | --- |
| Docker Desktop Linux engine endpoint unavailable in preflight | Local container-based services remain blocked until the engine is available or a database alternative is approved. |
| Local PostgreSQL executables absent from PATH in preflight | Native local PostgreSQL availability is unverified. Neon and the storage approach remain proposals. |
| Native coverage beyond verified patch path | Shell, MCP, and operational approval behavior require separate native acceptance cases. |
| Remote ingestion and dashboard pending | Day 2 remains outside this work. |
