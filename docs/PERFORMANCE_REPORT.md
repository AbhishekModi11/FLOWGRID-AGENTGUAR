# Phase 2A performance

Tests ran on Windows with Python 3.14.3, Node 24, a single Uvicorn worker, and disposable PostgreSQL 17.10.0 on loopback. The database was local with no remote region configured. For ingestion the workload enrolled 50 agents, then concurrently submitted one five-event batch per agent with 10 client workers in a single workspace. The tail latency includes contention on the workspace transaction lock, which preserves replay order.

| Measurement | Observed |
| --- | --- |
| Local policy p95 | 0.846 ms over 1,000 warmed patch evaluations. This measures policy evaluation inside one Node process. |
| Batch ingestion p95 | 763.0 ms. The 200 ms target was missed. |
| Ingestion throughput | 152.3 events/s across the 250-event burst. All committed SSE notices were drained 1.778 s after the burst started. |
| SSE acknowledgment-to-arrival p95 | 253.3 ms across 20 serial samples. |
| Duplicate logical records | Zero in the eight-way concurrent retry case. |
| Local policy network calls | Zero by design. The separate process handles network activity. |

The workload excludes Neon RTT, TLS overhead, and cloud cold starts. The local throughput and SSE measurements are summarized in the [Phase 2A report](DAY_2_BACKEND_REPORT.md). SSE timing from HTTP acknowledgment to receipt is a proxy for committed delivery. It is not a direct database commit timestamp.

Reproduce by migrating a disposable PostgreSQL database, setting `FLOWGRID_TEST_DATABASE=1` and `FLOWGRID_PERFORMANCE=1`, then running `python -m pytest -q -s -k fifty_agent` from `backend/`. Thin loops, workspace contention, and sustained retention behavior remain performance work before distributed deployment.
