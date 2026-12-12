# Automated Test & Hardening Report

- **Generated at:** 2026-12-12T19:52:30.433Z
- **Node.js:** v24.12.0
- **Database:** PostgreSQL (Neon serverless, isolated test DB)

## Suite Summary

| Suite | Suites | Tests | Passed | Failed | Duration |
|---|---:|---:|---:|---:|---:|
| Backend Unit | 22 | 106 | 106 | 0 | 16.3s |
| Backend Integration | 8 | 39 | 39 | 0 | 82.5s |
| Backend Security & Fuzz | 2 | 8 | 8 | 0 | 20.5s |
| Backend Stress (Run 3) | 2 | 16 | 16 | 0 | 104.4s |
| Frontend (Vitest) | 30 | 38 | 38 | 0 | - |

## Backend Unit Coverage

| Metric | Coverage |
|---|---:|
| Statements | 48.58% |
| Branches | 39.82% |
| Functions | 38.67% |
| Lines | 49.33% |

## Concurrency & Stress Results (`stress-metrics.json`)

| Scenario | Requests | Outcomes | p50 (ms) | p95 (ms) | Max (ms) | Throughput (req/s) | Invariants |
|---|---:|---|---:|---:|---:|---:|---|
| 1. 100 users vs 10 seats | 100 | 201:10, 409:90 | 5739 | 7319.7 | 7463.3 | 13.3 | PASS |
| 2. 100 users random 1-3 tickets vs 50 seats | 100 | 201:26, 409:74 | 7411.6 | 8916.1 | 9204.2 | 10.9 | PASS |
| 3. 1 user 50 parallel vs 20 seats | 50 | 201:20, 409:30 | 4936.6 | 5954.6 | 6008 | 8.3 | PASS |
| 4. 100 users compete for 1 seat | 100 | 201:1, 409:99 | 3458.5 | 5102.7 | 5320.3 | 18.8 | PASS |
| 5. 30 parallel cancels same booking | 30 | 200:1, 409:29 | 2002 | 3201 | 3305.1 | 9.1 | PASS |
| 6. 40 users book-cancel-book churn | 70 | 200:15, 201:30, 409:25 | 4200.9 | 6229.7 | 7104.6 | 5.9 | PASS |
| 7. 50 parallel add-seats (+10 each) | 50 | 200:50 | 1178.8 | 1354.5 | 1374.8 | 36.2 | PASS |
| 8. 50 bookings vs delete race | 51 | 201:47, 204:1, 404:3 | 5430.2 | 9839.5 | 10206.2 | 5 | PASS |
| 9. 30 bookings vs price updates | 32 | 200:2, 201:30 | 3646.4 | 6022 | 6214.6 | 5.1 | PASS |
| 10. 20 parallel duplicate eventCode | 20 | 201:1, 409:19 | 566.5 | 649.4 | 649.4 | 30.6 | PASS |
| 11. 20 parallel duplicate email register | 20 | 201:1, 409:19 | 2439 | 2559.2 | 2559.2 | 7.8 | PASS |
| 12. Mixed storm (~100 concurrent ops) | 110 | 200:80, 201:30 | 4064.8 | 4619.4 | 4697.7 | 17.2 | PASS |
| 13. Event-start 1ms boundary | 2 | 201:1, 409:1 | 662.1 | 662.1 | 662.1 | 1.5 | PASS |
| 14. Cursor walk under concurrent writes | 16 | 200:6, 201:5, 204:5 | 382.1 | 665.9 | 665.9 | 3.4 | PASS |

## Stress Stability (3 Consecutive Runs)

| Run | Suites | Passed | Failed | Duration | Status |
|---|---:|---:|---:|---:|---|
| Run 1 | 2 | 16 | 0 | 100.6s | PASS |
| Run 2 | 2 | 16 | 0 | 99.7s | PASS |
| Run 3 | 2 | 16 | 0 | 104.4s | PASS |

## Security & Robustness Checklist

| Check | Status |
|---|---|
| JWT signature tamper, alg=none, wrong secret, expired, non-UUID sub, deleted user -> 401 | PASS |
| Non-admin role on admin endpoints -> 403 | PASS |
| IDOR protection on /bookings/me and /bookings/:id/cancel -> 404 | PASS |
| Mass assignment & prototype pollution blocked | PASS |
| SQL injection & LIKE wildcards treated as literal text | PASS |
| Invalid tickets/seats matrix & DB-edge inputs (null bytes, NUMERIC overflow, bad dates) -> 400 | PASS |
| Helmet headers, no X-Powered-By, strict CORS origin + Idempotency-Key | PASS |
| Seeded route fuzz harness (50 iterations, seed 20261213, 0 x 5xx) | PASS |

## Dependency Audit (`npm audit --omit=dev`)

| Package Scope | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Backend | 0 | 1 | 0 | 0 | 1 |
| Frontend | 0 | 1 | 0 | 0 | 1 |

## Known Limitations

- Idempotency keys in `idempotency_keys` are retained indefinitely (no TTL/cleanup job yet).
- No HTTP rate limiting is configured on auth or booking endpoints.
- Frontend stores JWTs in `localStorage` (trade-off for SPA simplicity; mitigate with strict CSP and short token TTL in production).
- No refresh-token rotation endpoint; users re-authenticate after JWT expiry.
