# Automated Test & Hardening Report

- **Generated at:** 2026-12-12T20:32:13.004Z
- **Node.js:** v24.12.0
- **Database:** PostgreSQL (Neon serverless, isolated test DB)
- **Coverage Source:** Combined Backend Unit + Integration suites (`jest --selectProjects unit integration --coverage --runInBand`)

## Suite Summary

| Suite | Suites / Files | Tests | Passed | Failed | Duration |
|---|---:|---:|---:|---:|---:|
| Backend Unit | 24 | 110 | 110 | 0 | 7.9s |
| Backend Integration | 9 | 45 | 45 | 0 | 83.9s |
| Backend Security & Fuzz | 2 | 8 | 8 | 0 | 14.3s |
| Backend Stress (Run 3) | 2 | 16 | 16 | 0 | 98.7s |
| Frontend (Vitest) | 15 | 38 | 38 | 0 | - |

## Combined Backend Coverage (Unit + Integration)

| Scope | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| **Overall** | **84.03%** | **64.94%** | **84.55%** | **85.52%** |
| `src/controllers/` | 77% | 54.29% | 83.87% | 77% |
| `src/services/` | 88.36% | 71.31% | 79.75% | 89.68% |
| `src/models/` | 75.24% | 57.47% | 87.93% | 80.63% |
| `src/middlewares/` | 85.09% | 78.05% | 100% | 84.82% |
| `src/utils/` | 100% | 100% | 100% | 100% |
| `src/validators/` | 97.78% | 66.67% | 85.71% | 97.78% |

## Concurrency & Stress Results (`stress-metrics.json`)

| Scenario | Requests | Status Histogram | p50 (ms) | p95 (ms) | Max (ms) | Throughput (req/s) | Invariants |
|---|---:|---|---:|---:|---:|---:|---|
| 1. 100 users vs 10 seats | 100 | 201x10, 409x90 | 6025.9 | 7603.6 | 7787.1 | 12.8 | PASS |
| 2. 100 users random 1-3 tickets vs 50 seats | 100 | 201x23, 409x77 | 6867.6 | 8515.3 | 8689.1 | 11.5 | PASS |
| 3. 1 user 50 parallel vs 20 seats | 50 | 201x20, 409x30 | 4954.2 | 5935.7 | 5960.2 | 8.4 | PASS |
| 4. 100 users compete for 1 seat | 100 | 201x1, 409x99 | 3608 | 5236.7 | 5411 | 18.4 | PASS |
| 5. 30 parallel cancels same booking | 30 | 200x1, 409x29 | 2041.5 | 3242.8 | 3320 | 9 | PASS |
| 6. 40 users book-cancel-book churn | 70 | 200x15, 201x30, 409x25 | 3973.1 | 5256 | 6652.2 | 6.2 | PASS |
| 7. 50 parallel add-seats (+10 each) | 50 | 200x50 | 1231.1 | 1435.6 | 1436.6 | 34.7 | PASS |
| 8. 50 bookings vs delete race | 51 | 201x46, 204x1, 404x4 | 5291.8 | 9695.2 | 10064.7 | 5.1 | PASS |
| 9. 30 bookings vs price updates | 32 | 200x2, 201x30 | 3629.6 | 5892 | 6102.2 | 5.2 | PASS |
| 10. 20 parallel duplicate eventCode | 20 | 201x1, 409x19 | 521.3 | 623.2 | 623.2 | 32 | PASS |
| 11. 20 parallel duplicate email register | 20 | 201x1, 409x19 | 2452.7 | 2574.9 | 2574.9 | 7.8 | PASS |
| 12. Mixed storm (~100 concurrent ops) | 110 | 200x80, 201x30 | 4041 | 4598.4 | 4617.9 | 17.6 | PASS |
| 13. Event-start 1ms boundary | 2 | 201x1, 409x1 | 603 | 603 | 603 | 1.7 | PASS |
| 14. Cursor walk under concurrent writes | 16 | 200x6, 201x5, 204x5 | 368.5 | 619.3 | 619.3 | 3.4 | PASS |

## Stress Stability (3 Consecutive Runs)

| Run | Suites | Passed | Failed | Duration | Status |
|---|---:|---:|---:|---:|---|
| Run 1 | 2 | 16 | 0 | 88.9s | PASS |
| Run 2 | 2 | 16 | 0 | 97.4s | PASS |
| Run 3 | 2 | 16 | 0 | 98.7s | PASS |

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
| All | None | - | No production vulnerabilities reported | - | - | - | - | - |

## Known Limitations

- Idempotency keys in `idempotency_keys` are retained indefinitely (no TTL/cleanup job yet).
- No HTTP rate limiting is configured on auth or booking endpoints.
- Frontend stores JWTs in `localStorage` (trade-off for SPA simplicity; mitigate with strict CSP and short token TTL in production).
- No refresh-token rotation endpoint; users re-authenticate after JWT expiry.
- Uploaded event images are stored on local disk (`backend/uploads/`) and served via Express static middleware; ephemeral container filesystems require object storage (S3/R2) in production.
