# Automated Test & Hardening Report

- **Generated at:** 2026-12-12T20:11:50.386Z
- **Node.js:** v24.12.0
- **Database:** PostgreSQL (Neon serverless, isolated test DB)
- **Coverage Source:** Combined Backend Unit + Integration suites (`jest --selectProjects unit integration --coverage --runInBand`)

## Suite Summary

| Suite | Suites / Files | Tests | Passed | Failed | Duration |
|---|---:|---:|---:|---:|---:|
| Backend Unit | 23 | 109 | 109 | 0 | 8.6s |
| Backend Integration | 9 | 45 | 45 | 0 | 85.2s |
| Backend Security & Fuzz | 2 | 8 | 8 | 0 | 22.1s |
| Backend Stress (Run 3) | 2 | 16 | 16 | 0 | 98.9s |
| Frontend (Vitest) | 15 | 38 | 38 | 0 | - |

## Combined Backend Coverage (Unit + Integration)

| Scope | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| **Overall** | **84.01%** | **64.89%** | **84.43%** | **85.5%** |
| `src/controllers/` | 77% | 54.29% | 83.87% | 77% |
| `src/services/` | 88.36% | 71.31% | 79.75% | 89.68% |
| `src/models/` | 75.24% | 57.47% | 87.93% | 80.63% |
| `src/middlewares/` | 85.09% | 78.05% | 100% | 84.82% |
| `src/utils/` | 100% | 100% | 100% | 100% |
| `src/validators/` | 97.73% | 57.14% | 83.33% | 97.73% |

## Concurrency & Stress Results (`stress-metrics.json`)

| Scenario | Requests | Status Histogram | p50 (ms) | p95 (ms) | Max (ms) | Throughput (req/s) | Invariants |
|---|---:|---|---:|---:|---:|---:|---|
| 1. 100 users vs 10 seats | 100 | 201x10, 409x90 | 5777.5 | 7317.5 | 7559.1 | 13.2 | PASS |
| 2. 100 users random 1-3 tickets vs 50 seats | 100 | 201x25, 409x75 | 7464.6 | 9089.6 | 9284.4 | 10.8 | PASS |
| 3. 1 user 50 parallel vs 20 seats | 50 | 201x20, 409x30 | 5031.7 | 6013.4 | 6125.1 | 8.2 | PASS |
| 4. 100 users compete for 1 seat | 100 | 201x1, 409x99 | 3462.2 | 5292.6 | 5529.1 | 18 | PASS |
| 5. 30 parallel cancels same booking | 30 | 200x1, 409x29 | 2167.3 | 3475.3 | 3588 | 8.4 | PASS |
| 6. 40 users book-cancel-book churn | 70 | 200x15, 201x30, 409x25 | 3971.1 | 6512.7 | 7137.2 | 5.9 | PASS |
| 7. 50 parallel add-seats (+10 each) | 50 | 200x50 | 1196.2 | 1393.7 | 1402.8 | 35.5 | PASS |
| 8. 50 bookings vs delete race | 51 | 201x48, 204x1, 404x2 | 5492.9 | 9750 | 10145 | 5 | PASS |
| 9. 30 bookings vs price updates | 32 | 200x2, 201x30 | 3404 | 5624.6 | 5816 | 5.5 | PASS |
| 10. 20 parallel duplicate eventCode | 20 | 201x1, 409x19 | 502.2 | 597.1 | 597.1 | 33.4 | PASS |
| 11. 20 parallel duplicate email register | 20 | 201x1, 409x19 | 2210.5 | 2231.9 | 2231.9 | 9 | PASS |
| 12. Mixed storm (~100 concurrent ops) | 110 | 200x80, 201x30 | 3966.3 | 4541.5 | 4583.8 | 17.8 | PASS |
| 13. Event-start 1ms boundary | 2 | 201x1, 409x1 | 562.7 | 562.7 | 562.7 | 1.8 | PASS |
| 14. Cursor walk under concurrent writes | 16 | 200x6, 201x5, 204x5 | 337.6 | 562 | 562 | 3.7 | PASS |

## Stress Stability (3 Consecutive Runs)

| Run | Suites | Passed | Failed | Duration | Status |
|---|---:|---:|---:|---:|---|
| Run 1 | 2 | 16 | 0 | 93.1s | PASS |
| Run 2 | 2 | 16 | 0 | 87.7s | PASS |
| Run 3 | 2 | 16 | 0 | 98.9s | PASS |

## Security & Fuzz Named Test Cases

| Test Case | Status |
|---|---|
| rejects tampered, alg=none, wrong-secret, expired, non-UUID sub, forged admin, and deleted-user tokens with 401; non-admin with 403 | PASS |
| prevents IDOR on booking cancel and /bookings/me | PASS |
| blocks mass assignment and prototype pollution payloads | PASS |
| treats SQL injection and LIKE wildcards as literal text | PASS |
| rejects entire invalid tickets/seats input matrix with 400 and leaves seats unchanged | PASS |
| rejects DB-edge inputs (null bytes, NUMERIC(10,2) overflow, bad dates, oversized/malformed JSON) with 400/413, never 500 | PASS |
| round-trips Unicode/emoji/RTL text and includes helmet + CORS headers without X-Powered-By | PASS |
| fuzzes all API routes with seeded nasty payloads without any 5xx or leaked details (seed=20261213) | PASS |

## Dependency Audit (`npm audit --omit=dev`)

| Scope | Package | Severity | Advisory | Vulnerable Range | Fix Available | Dependency | Reachable in Prod | Recommendation |
|---|---|---|---|---|---|---|---|---|
| Backend | `zod` | high | Zod can exhaust memory while validating oversized constrained collections | `<4.6.6` | Yes (zod) | Direct | Check call path in runtime bundle | Upgrade via `npm audit fix` or bump parent dependency in a dedicated maintenance PR. |
| Frontend | `zod` | high | Zod can exhaust memory while validating oversized constrained collections | `<4.6.6` | Yes (zod) | Direct | Check call path in runtime bundle | Upgrade via `npm audit fix` or bump parent dependency in a dedicated maintenance PR. |

## Known Limitations

- Idempotency keys in `idempotency_keys` are retained indefinitely (no TTL/cleanup job yet).
- No HTTP rate limiting is configured on auth or booking endpoints.
- Frontend stores JWTs in `localStorage` (trade-off for SPA simplicity; mitigate with strict CSP and short token TTL in production).
- No refresh-token rotation endpoint; users re-authenticate after JWT expiry.
- Uploaded event images are stored on local disk (`backend/uploads/`) and served via Express static middleware; ephemeral container filesystems require object storage (S3/R2) in production.
