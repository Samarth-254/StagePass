# StagePass — Event Ticket Booking System

A full-stack Event Ticket Booking System built with strict Test-Driven Development (TDD), clean one-way backend layering, PostgreSQL transactional concurrency control, keyset cursor pagination, window-virtualized infinite scrolling, and idempotent booking requests.

## Table of Contents

- [1. Overview & Features](#1-overview--features)
- [2. Tech Stack](#2-tech-stack)
- [3. Architecture](#3-architecture)
- [4. Business Rules Traceability](#4-business-rules-traceability)
- [5. Concurrency & Data Integrity Design](#5-concurrency--data-integrity-design)
- [6. Design Decisions & Assumptions](#6-design-decisions--assumptions)
- [7. API Reference](#7-api-reference)
- [8. Getting Started](#8-getting-started)
- [9. Running Tests](#9-running-tests)
- [10. Test Report](#10-test-report)
- [11. Screenshots](#11-screenshots)
- [12. Project Structure](#12-project-structure)
- [13. Security Considerations & Known Limitations](#13-security-considerations--known-limitations)
- [14. My AI Usage](#14-my-ai-usage)
- [15. Submission Checklist](#15-submission-checklist)

---

## 1. Overview & Features

StagePass lets attendees discover upcoming events across concerts, conferences, sports, and theatre, search with multi-criteria filters, book seats atomically without overselling, download branded QR e-ticket PDFs, and cancel eligible bookings with automatic seat restoration. Administrators manage the event catalog, expand seat capacity, inspect analytics/attendees, check in QR passes, export CSV reports, and import event schedules from PDFs or images.

### Quick Start (5 Commands)

```bash
cd backend && npm install && cp .env.example .env && npm run migrate:latest && npm run seed:admin && npm run seed:demo
npm run dev
# In a second terminal:
cd frontend && npm install && npm run dev
```

### Demo Credentials (Seeded Admin & Demo User)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `12345678` |
| Demo User | `demo@example.com` | `demo123456` |

### Core Specification Features
- **Authentication & RBAC:** JWT-based registration/login (`bcryptjs`), role enforcement (`user` / `admin`), profile management (`name` and `phone`, email locked).
- **Event Catalog & Search:** Upcoming event listing, multi-filter search (`name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`) with literal `ILIKE` wildcard escaping, and deterministic sorting.
- **Transactional Booking & Cancellation:** Atomic seat decrement inside PostgreSQL transactions, integer-cents price math, price snapshot on booking, and row-locked cancellations.
- **Admin Event Management:** Create, partial update, soft delete (cascading cancellation of confirmed bookings), and atomic seat additions.

### Beyond the Spec
- **Admin Analytics, Attendee Console & CSV Export:** Revenue KPIs, 7-day trends, category breakdown, attendee inspection modal with QR pass, and formula-safe CSV export.
- **QR Code E-Tickets & Venue Check-in Scanner:** Branded PDF 1.4 e-ticket generation with embedded vector QR code (`STAGEPASS:<bookingId>`), hover/click QR zoom on tickets, and an admin **QR Check-in Scanner** (under **Admin Console → Bookings & Attendees**). The QR encodes a plain-text pass payload (`STAGEPASS:<bookingId>`, not a web URL), so scanning it via the in-app camera scanner (on browsers supporting `BarcodeDetector`) or entering the 8-character Pass ID (`#XXXXXXXX`) marks the booking checked in via `POST /api/admin/bookings/check-in` and atomically rejects cancelled or duplicate check-ins (`ALREADY_CHECKED_IN`).
- **Optional Email OTP & Notifications (Brevo):** Optional 2-step email verification for bookings and IST-formatted confirmation emails via Brevo (`NoopEmailService` is wired when unconfigured or in tests). **OTP is never required by the API:** `POST /api/events/:id/book { tickets }` works directly without any `verificationToken`.
- **Admin Image Uploads:** Binary JPEG/PNG/WebP/GIF/AVIF uploads validated by magic bytes, stored under `backend/uploads/` with random UUID filenames, and served at `/uploads/<filename>` with `X-Content-Type-Options: nosniff` (note: local disk storage is ephemeral in containerized deployments; use S3/R2 in production).
- **Gemini Vision Document Import:** Admin PDF/PNG/JPEG schedule extraction via `@google/genai` (`gemini-3.5-flash-lite`) structured JSON output, dry-run validation preview, inline editing, and per-row import confirmation.
- **Keyset Cursor Pagination & Window-Virtualized Infinite Scroll:** Microsecond-precision Postgres keyset cursors (`nextCursor`, `hasMore`) paired with `@tanstack/react-virtual` `useWindowVirtualizer` on `EventsPage` and `MyBookingsPage`.
- **Booking `Idempotency-Key` Support:** Optional `Idempotency-Key` header with SHA-256 payload verification and atomic `ON CONFLICT` replay (`Idempotent-Replay: true`).

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Backend Runtime | Node.js 24, TypeScript (strict), Express 4 |
| Database & Query Builder | PostgreSQL (Neon / local), Knex, `pg` |
| Validation & Security | Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `multer` |
| AI Document Import | `@google/genai` (`gemini-3.5-flash-lite`) |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS 4 |
| State, Routing & Virtualization | `@tanstack/react-query`, `@tanstack/react-virtual`, `react-router-dom`, `axios` |
| Testing | Jest, `ts-jest`, Supertest, Vitest, React Testing Library |

---

## 3. Architecture

### 3a. System Context

```mermaid
flowchart LR
  Browser["Browser SPA (React + Vite)"] -->|"HTTPS / JSON + Bearer JWT"| API["Express REST API"]
  API -->|"Knex + pg Pool (SSL)"| DB[("PostgreSQL")]
  API -.->|"Optional: Document Import"| Gemini["Google Gemini Vision API"]
  API -.->|"Optional: OTP & Confirmations"| Brevo["Brevo Transactional Email API"]
```

### 3b. Backend Layered Architecture

Dependencies flow strictly one way: `routes -> controllers -> services -> models -> PostgreSQL`. Services never import Express types or `env`; all dependencies (`Clock`, `TransactionManager`, repositories, config values) are constructor-injected via `container.ts`, making unit testing with in-memory fakes fast and deterministic.

```mermaid
flowchart TD
  Server["server.ts (loads env, listens)"] --> App["app.ts (createApp)"]
  Container["container.ts (Composition Root)"] --> App
  App --> Routes["routes/ (HTTP verbs + validate + auth)"]
  Routes --> Controllers["controllers/ (thin req/res mapping)"]
  Controllers --> Services["services/ (all business rules & tx boundaries)"]
  Services --> Models["models/ (all SQL / Knex queries)"]
  Models --> PG[("PostgreSQL")]
  Middlewares["middlewares/ (auth, validate, errorHandler, upload)"] -.-> Routes
  Errors["errors/AppError.ts"] -.-> Services
  Utils["utils/ (clock, money, cursor, transaction)"] -.-> Services
```

### 3c. Frontend Architecture

```mermaid
flowchart LR
  Pages["pages/ (EventsPage, MyBookingsPage, AdminPage)"] --> Hooks["hooks/ (React Query & Infinite Queries)"]
  Pages --> Components["components/ (Presentational UI & VirtualInfiniteList)"]
  Hooks --> Api["api/ (authApi, eventsApi, bookingsApi, adminApi, eventImportApi)"]
  Api --> Http["api/httpClient.ts (Axios + JWT + 401 redirect)"]
  Context["context/AuthContext.tsx"] --> Pages
  Hooks --> Cache["utils/infiniteCache.ts (setQueriesData + lazy invalidate)"]
```

### 3d. Entity-Relationship Diagram

```mermaid
erDiagram
  users ||--o{ bookings : "places"
  events ||--o{ bookings : "has"
  users ||--o{ idempotency_keys : "owns"
  bookings |o--o{ idempotency_keys : "links"

  users {
    uuid id PK
    text name
    text email UK
    text password_hash
    text role
    varchar phone
    timestamptz created_at
  }

  events {
    uuid id PK
    text event_code UK
    text name
    text venue
    text category
    timestamptz date_time
    numeric ticket_price
    int total_seats
    int seats_available
    text image_url
    text description
    timestamptz deleted_at
    timestamptz created_at
    timestamptz updated_at
  }

  bookings {
    uuid id PK
    uuid user_id FK
    uuid event_id FK
    int tickets
    numeric total_price
    text status
    timestamptz booked_at
    timestamptz cancelled_at
    timestamptz checked_in_at
    text attendee_name
    text attendee_email
    text attendee_phone
  }

  idempotency_keys {
    uuid id PK
    uuid user_id FK
    text key
    text request_hash
    uuid booking_id FK
    timestamptz created_at
  }
```

### 3e. Key Sequence Diagrams

#### Atomic Booking & Failure Branches

```mermaid
sequenceDiagram
  participant C as Client
  participant Ctrl as BookingController
  participant Svc as BookingService
  participant DB as PostgreSQL

  C->>Ctrl: POST /api/events/:id/book {tickets}
  Ctrl->>Svc: bookTicketsIdempotent(userId, eventId, tickets)
  Svc->>DB: BEGIN
  Svc->>DB: UPDATE events SET seats_available = seats_available - n WHERE id=? AND deleted_at IS NULL AND date_time > now AND seats_available >= n RETURNING *
  alt Row updated
    Svc->>DB: INSERT INTO bookings (...) RETURNING *
    Svc->>DB: COMMIT
    Svc-->>Ctrl: 201 { booking }
  else 0 rows updated
    Svc->>DB: SELECT * FROM events WHERE id=? AND deleted_at IS NULL
    alt Missing or deleted
      Svc->>DB: ROLLBACK
      Svc-->>Ctrl: 404 EVENT_NOT_FOUND
    else date_time <= now
      Svc->>DB: ROLLBACK
      Svc-->>Ctrl: 409 EVENT_ALREADY_STARTED
    else Insufficient seats
      Svc->>DB: ROLLBACK
      Svc-->>Ctrl: 409 INSUFFICIENT_SEATS
    end
  end
```

#### Idempotent Booking Replay

```mermaid
sequenceDiagram
  participant C as Client
  participant Svc as BookingService
  participant DB as PostgreSQL

  C->>Svc: POST /book (Idempotency-Key: K)
  Svc->>DB: BEGIN
  Svc->>DB: INSERT INTO idempotency_keys ... ON CONFLICT (user_id, key) DO NOTHING
  alt First request (no conflict)
    Svc->>DB: Decrement seats + INSERT booking + attach booking_id
    Svc->>DB: COMMIT
    Svc-->>C: 201 { booking }
  else Conflict (key exists)
    Svc->>DB: SELECT * FROM idempotency_keys WHERE user_id=? AND key=?
    alt request_hash != sha256(eventId:tickets)
      Svc->>DB: ROLLBACK
      Svc-->>C: 422 IDEMPOTENCY_KEY_REUSED
    else Same request_hash
      Svc->>DB: SELECT booking + event WHERE id = booking_id
      Svc->>DB: COMMIT
      Svc-->>C: 201 { booking } + Header Idempotent-Replay: true
    end
  end
```

#### Cancellation Flow

```mermaid
sequenceDiagram
  participant C as User
  participant Svc as BookingService
  participant DB as PostgreSQL

  C->>Svc: POST /api/bookings/:id/cancel
  Svc->>DB: BEGIN
  Svc->>DB: SELECT * FROM bookings WHERE id=? AND user_id=? FOR UPDATE
  alt Not found or owned by another user
    Svc->>DB: ROLLBACK
    Svc-->>C: 404 BOOKING_NOT_FOUND
  else status == cancelled
    Svc->>DB: ROLLBACK
    Svc-->>C: 409 ALREADY_CANCELLED
  else event.date_time <= now
    Svc->>DB: ROLLBACK
    Svc-->>C: 409 EVENT_ALREADY_STARTED
  else Eligible
    Svc->>DB: UPDATE bookings SET status='cancelled', cancelled_at=now WHERE id=? AND status='confirmed'
    Svc->>DB: UPDATE events SET seats_available = seats_available + tickets
    Svc->>DB: COMMIT
    Svc-->>C: 200 { booking }
  end
```

#### Document Import Flow (Gemini Vision)

```mermaid
sequenceDiagram
  participant A as Admin UI
  participant Svc as EventImportService
  participant G as GeminiDocumentExtractor
  participant Ev as EventService

  A->>Svc: POST /api/events/import/preview (PDF/PNG/JPEG)
  Svc->>Svc: Validate size <= 10MB & magic bytes
  Svc->>G: extract({ buffer, mimeType })
  G-->>Svc: RawExtractedEvent[]
  Svc->>Ev: validateCreateCandidate(row) (dry-run, no DB writes)
  Svc-->>A: 200 { rows, summary }
  A->>Svc: POST /api/events/import/confirm { events }
  loop Each row independently
    Svc->>Ev: createEvent(row)
  end
  Svc-->>A: 200 { results, summary }
```

#### Cursor Pagination & Virtual Infinite Scroll

```mermaid
sequenceDiagram
  participant U as Window Scroll
  participant V as VirtualInfiniteList
  participant Q as useInfiniteEvents
  participant API as Express + PostgreSQL

  U->>V: Visible row approaches bottom (threshold=2)
  V->>Q: shouldFetchNextPage() -> fetchNextPage()
  Q->>API: GET /api/events?limit=20&cursor=...
  API-->>Q: { data, pagination, nextCursor, hasMore }
  Q-->>V: Flatten & dedupe pages by id
```

### 3f. Booking State Diagram

```mermaid
stateDiagram-v2
  [*] --> confirmed : Atomic seat decrement succeeds
  confirmed --> checked_in : Admin checks in pass at gate
  confirmed --> cancelled : Owner cancels before event start
  confirmed --> cancelled : Admin soft-deletes event
  checked_in --> [*]
  cancelled --> [*]
```

---

## 4. Business Rules Traceability

| Rule | Enforced Where (Service + DB) | Proven By Test |
|---|---|---|
| Unique `event_code` (uppercase trimmed) | `EventService.createEvent` / `updateEvent` + `events.event_code` UNIQUE | `backend/tests/integration/events.test.ts`, `backend/tests/stress/concurrency.stress.test.ts` |
| Unique user email (lowercased) & forced `user` role | `AuthService.register` + `registerSchema.strict()` + `users.email` UNIQUE | `backend/tests/unit/auth.service.test.ts`, `backend/tests/integration/auth.test.ts`, `backend/tests/security/security.test.ts` |
| Ticket count integer `1..100000` | `bookTicketsSchema` | `backend/tests/integration/bookings.test.ts`, `backend/tests/security/security.test.ts` |
| Invalid requests leave `seats_available` unchanged | `bookTicketsSchema` + transactional rollback | `backend/tests/integration/bookings.test.ts`, `backend/tests/security/security.test.ts` |
| No booking/editing past events | `EventService` / `BookingService` via injected `Clock` | `backend/tests/unit/event.service.test.ts`, `backend/tests/integration/bookings.test.ts`, `backend/tests/stress/concurrency.stress.test.ts` |
| Atomic seat decrement & no oversell | `EventModel.decrementSeatsIfAvailable` + `CHECK (seats_available >= 0 AND seats_available <= total_seats)` | `backend/tests/integration/bookings.test.ts`, `backend/tests/stress/concurrency.stress.test.ts` |
| Booking record fields & price snapshot | `BookingService.executeBookingTx` stores `total_price` snapshot | `backend/tests/integration/bookings.test.ts`, `backend/tests/stress/concurrency.stress.test.ts` |
| Owner-only cancellation before start, returns seats, no double cancel | `BookingService.cancelBooking` (`FOR UPDATE` scoped to `user_id`, conditional `status='confirmed'`) | `backend/tests/integration/bookings.test.ts`, `backend/tests/stress/concurrency.stress.test.ts`, `backend/tests/security/security.test.ts` |
| `add-seats` admin only (`1..10000`) | `authorize('admin')` + `addSeatsSchema` + `EventModel.addSeats` | `backend/tests/integration/events.test.ts`, `backend/tests/stress/concurrency.stress.test.ts` |
| Multi-filter search (`ILIKE` escaped, AND filters, deterministic sort) | `EventService.searchEvents` + `EventModel.searchUpcoming` | `backend/tests/integration/events.test.ts`, `backend/tests/integration/cursorPagination.test.ts` |
| Admin-only catalog, upload, import, check-in & CSV routes | `authorize('admin')` middleware | `backend/tests/integration/events.test.ts`, `backend/tests/integration/eventImport.test.ts`, `backend/tests/integration/hardeningVerify.test.ts` |
| Frontend: Book disabled when `SOLD_OUT` / `STARTED` | `getEventStatus` + `EventCard` + `BookModal` | `frontend/src/utils/eventStatus.test.ts`, `frontend/src/components/events/BookModal.test.tsx` |
| Frontend: Cancel shown only when `canCancel === true` | `BookingCard` | `frontend/src/components/bookings/BookingCard.test.tsx` |

---

## 5. Concurrency & Data Integrity Design

- **Atomic Seat Decrement:** `UPDATE events SET seats_available = seats_available - $n WHERE id = $id AND deleted_at IS NULL AND date_time > $now AND seats_available >= $n RETURNING *` prevents read-then-write races without pessimistic table locks.
- **Database Safety Nets:** `CHECK (seats_available >= 0 AND seats_available <= total_seats)`, `CHECK (ticket_price >= 0)`, `CHECK (tickets >= 1)`, and unique constraints on `users(email)`, `events(event_code)`, and `idempotency_keys(user_id, key)`.
- **Consistent Lock Ordering:** Cancellations lock `bookings` (`FOR UPDATE`) then update `events`; event deletions update `events` (`softDelete`, restoring `seats_available = total_seats`) then cancel `bookings`.
- **Microsecond Keyset Cursors:** Sort keys are selected directly from Postgres via `to_char(... AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')` rather than JS `Date` milliseconds, preventing gaps/duplicates on microsecond-adjacent rows.
- **Idempotency Replay:** `INSERT ... ON CONFLICT (user_id, key) DO NOTHING` serializes concurrent retries on the same key and verifies `sha256(eventId:tickets)` before returning `Idempotent-Replay: true`.
- **Verified Invariants:** Every stress scenario asserts `assertDbInvariants(db)` — see [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

---

## 6. Design Decisions & Assumptions

- **Admin via CLI seed (`seed:admin`), never public registration:** `registerSchema` is `.strict()` and always assigns `role: 'user'`.
- **404 for non-owner cancel/lookup:** Prevents leaking existence of another user's booking ID (IDOR protection).
- **Soft delete + cascade cancel:** Deleting an event sets `deleted_at`, resets `seats_available = total_seats`, and cancels confirmed bookings in one transaction.
- **Money in integer cents & `NUMERIC(10,2)`:** All price math uses `utils/money.ts` to avoid IEEE-754 floating-point drift.
- **UTC storage, IST/local display:** Postgres stores `timestamptz` UTC; frontend formats in local timezone and emails format in IST.
- **Protected `GET /api/events`:** All event catalog endpoints require `authenticate` per project specification.
- **Failed idempotent attempts roll back:** If the first attempt with an `Idempotency-Key` fails (e.g. `409 INSUFFICIENT_SEATS`), the transaction rolls back the key row so retries after adding seats succeed.

---

## 7. API Reference

All errors follow `{ "error": { "code": "...", "message": "...", "details"?: [...] } }`. Any route can also return `400 INVALID_JSON` (malformed JSON body), `413 PAYLOAD_TOO_LARGE` (body exceeds size limit), or `500 INTERNAL_SERVER_ERROR` (unexpected server error, never leaking stack traces).

| Method | Path | Auth | Request | Success | Error Codes |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | - | `200 { status, timestamp }` | - |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` | `201 { user }` | `VALIDATION_ERROR`, `EMAIL_ALREADY_EXISTS` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200 { token, user }` | `VALIDATION_ERROR`, `INVALID_CREDENTIALS` |
| `PATCH` | `/api/auth/profile` | User | `{ name?, phone? }` | `200 { user }` | `UNAUTHORIZED`, `VALIDATION_ERROR` |
| `GET` | `/api/events` | User | `?page` or `?cursor`, `?limit` | `200 { data, pagination, nextCursor, hasMore }` | `UNAUTHORIZED`, `VALIDATION_ERROR`, `INVALID_CURSOR` |
| `GET` | `/api/events/search` | User | `?name&venue&category&dateFrom&dateTo&minPrice&maxPrice&page&cursor&limit` | `200 { data, pagination, nextCursor, hasMore }` | `UNAUTHORIZED`, `VALIDATION_ERROR`, `INVALID_CURSOR` |
| `GET` | `/api/events/:id` | User | UUID `:id` | `200 { event }` | `UNAUTHORIZED`, `VALIDATION_ERROR`, `EVENT_NOT_FOUND` |
| `POST` | `/api/events` | Admin | `{ eventCode, name, venue, category, dateTime, ticketPrice, totalSeats, imageUrl?, description? }` | `201 { event }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `EVENT_CODE_EXISTS` |
| `PUT` | `/api/events/:id` | Admin | Partial event fields (no seats) | `200 { event }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `EVENT_NOT_FOUND`, `EVENT_CODE_EXISTS`, `EVENT_ALREADY_STARTED` |
| `DELETE` | `/api/events/:id` | Admin | UUID `:id` | `204` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `EVENT_NOT_FOUND` |
| `POST` | `/api/events/:id/add-seats` | Admin | `{ seats }` | `200 { event }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `EVENT_NOT_FOUND`, `EVENT_ALREADY_STARTED` |
| `POST` | `/api/events/import/preview` | Admin | `multipart/form-data` (`file`) | `200 { rows, summary }` | `UNAUTHORIZED`, `FORBIDDEN`, `FILE_REQUIRED`, `UNSUPPORTED_FILE_TYPE`, `FILE_TOO_LARGE`, `NO_EVENTS_FOUND`, `EXTRACTION_FAILED`, `EXTRACTION_TIMEOUT`, `EXTRACTION_NOT_CONFIGURED` |
| `POST` | `/api/events/import/confirm` | Admin | `{ events: [...] }` | `200 { results, summary }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR` |
| `POST` | `/api/events/:id/book` | User | `{ tickets, attendeeName?, attendeeEmail?, attendeePhone?, verificationToken? }`, optional `Idempotency-Key` | `201 { booking }` (`Idempotent-Replay: true` on replay) | `UNAUTHORIZED`, `VALIDATION_ERROR`, `EVENT_NOT_FOUND`, `EVENT_ALREADY_STARTED`, `INSUFFICIENT_SEATS`, `IDEMPOTENCY_KEY_REUSED` |
| `POST` | `/api/bookings/send-otp` | User | `{ eventId, email }` | `200 { sent }` | `UNAUTHORIZED`, `VALIDATION_ERROR` |
| `POST` | `/api/bookings/verify-otp` | User | `{ eventId, email, code }` | `200 { verified, verificationToken }` | `UNAUTHORIZED`, `VALIDATION_ERROR` |
| `GET` | `/api/bookings/me` | User | `?page` or `?cursor`, `?limit` | `200 { data, pagination, nextCursor, hasMore }` | `UNAUTHORIZED`, `VALIDATION_ERROR`, `INVALID_CURSOR` |
| `POST` | `/api/bookings/:id/cancel` | User | UUID `:id` | `200 { booking }` | `UNAUTHORIZED`, `VALIDATION_ERROR`, `BOOKING_NOT_FOUND`, `ALREADY_CANCELLED`, `EVENT_ALREADY_STARTED` |
| `POST` | `/api/uploads/image` | Admin | Raw image body (`image/jpeg|png|webp|gif`, max 3MB) | `201 { imageUrl }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR` |
| `GET` | `/api/admin/analytics` | Admin | - | `200 { analytics }` | `UNAUTHORIZED`, `FORBIDDEN` |
| `GET` | `/api/admin/bookings` | Admin | `?eventId&status&page&limit` | `200 { data, pagination }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR` |
| `GET` | `/api/admin/bookings/export` | Admin | `?eventId&status` | `200` (`text/csv`) | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR` |
| `POST` | `/api/admin/bookings/check-in` | Admin | `{ code }` | `200 { booking }` | `UNAUTHORIZED`, `FORBIDDEN`, `VALIDATION_ERROR`, `BOOKING_NOT_FOUND`, `ALREADY_CANCELLED`, `ALREADY_CHECKED_IN` |

### Example `curl` Requests

```bash
# 1. Register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Aarav Sharma","email":"aarav@example.com","password":"Password123!"}'

# 2. Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aarav@example.com","password":"Password123!"}'

# 3. Search upcoming concerts with cursor limit
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/events/search?category=concert&limit=20"

# 4. Idempotent ticket booking
curl -X POST http://localhost:3000/api/events/<EVENT_ID>/book \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"tickets":2}'
```

---

## 8. Getting Started

### Prerequisites
- Node.js (tested on `v24.12.0`)
- PostgreSQL 15+ (local Postgres or a free Neon database)

### Environment Variables (`backend/.env` & `frontend/.env`)

| Variable | Required | Default / Placeholder | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development \| test \| production` |
| `PORT` | No | `3000` | HTTP server port |
| `DATABASE_URL` | **Yes** | `postgresql://postgres:postgres@localhost:5432/event_booking_dev` | Pooled PostgreSQL URL |
| `DATABASE_URL_DIRECT` | No | - | Direct Postgres URL for migrations |
| `JWT_SECRET` | **Yes** | `replace-with-a-secure-random-secret-at-least-32-chars` | Min 32 chars |
| `JWT_EXPIRES_IN` | No | `1d` | JWT expiry duration |
| `CORS_ORIGIN` | **Yes** | `http://localhost:5173` | Allowed frontend origin |
| `BCRYPT_SALT_ROUNDS` | No | `10` | Bcrypt cost factor (`4..31`) |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | For `seed:admin` | `Admin User` / `admin@example.com` / `change-me-admin-password` | Admin seed credentials |
| `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` | For `seed:demo` | `demo@example.com` / `demo-password-123` | Demo user credentials |
| `BREVO_API_KEY` | No | - | Optional Brevo API key; without it `NoopEmailService` is wired |
| `BREVO_SENDER_EMAIL` | No | - | Optional Brevo verified sender email |
| `BREVO_SENDER_NAME` | No | `StagePass` | Optional Brevo sender display name |
| `BREVO_REPLY_TO` | No | - | Optional Brevo reply-to email address |
| `GEMINI_API_KEY` | No | - | Optional Gemini key; without it `/import/preview` returns `503 EXTRACTION_NOT_CONFIGURED` |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID |
| `GEMINI_TIMEOUT_MS` | No | `60000` | Gemini request timeout (ms) |
| `IMPORT_DEFAULT_TIMEZONE` | No | `Asia/Kolkata` | IANA timezone for imported dates |
| `VITE_API_BASE_URL` | No | `http://localhost:3000/api` | Frontend API base URL |

> **WARNING — Separate Test Database Required:** Integration, stress, and security suites **TRUNCATE** all tables between tests. Before running tests:
> 1. Create a separate PostgreSQL database or Neon branch (e.g. `neondb_test`).
> 2. Create `backend/.env.test.local` (gitignored) with `DATABASE_URL=<separate test database>`.
> 3. `backend/tests/globalSetup.ts` runs `assertSafeTestDatabase(devUrl, testUrl)` and aborts immediately if `testUrl` is missing or shares the same host + database name as `backend/.env`.

### Try the Document Import
1. Set `GEMINI_API_KEY=<your-key>` in `backend/.env` and start both servers.
2. Sign in as admin (`admin@example.com`), open the **Admin** console, and click **Import from document**.
3. Upload [docs/samples/sample-events.pdf](docs/samples/sample-events.pdf) and click **Analyze document** to inspect, edit, and confirm imported rows.

### Run Locally

```bash
# Backend
cd backend
npm install
cp .env.example .env
npm run migrate:latest
npm run seed:admin
npm run seed:demo
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

---

## 9. Running Tests

```bash
# Backend
cd backend
npm run test:unit          # Fast unit tests with in-memory fakes
npm run test:integration   # Supertest suites against test DB
npm run test:stress        # 16 concurrency/stress tests (180s timeout)
npm run test:security      # Security, DB-edge, and route fuzz tests
npm run test:coverage      # Unit + integration with coverage
npm run test:all           # All backend Jest projects in band
npm run report:tests       # Regenerates docs/TEST_REPORT.md + docs/test-reports/*.json

# Frontend
cd frontend
npm test                   # Vitest + React Testing Library
```

### CI/CD Pipeline
- **CI (GitHub Actions):** [.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push and pull request to `main` with two parallel jobs:
  - `backend`: spins up a `postgres:16-alpine` service container (`event_booking_test`), then runs `npm ci`, `npm run lint`, `npm run build`, `npm test` (unit + integration), and `npm run test:security`.
  - `frontend`: runs `npm ci`, `npm run lint`, `npm test`, and `npm run build`.
- **CD (Auto-Deploy on `main`):**
  - **Frontend (Vercel):** auto-builds `frontend/` and deploys to `https://stagepass-vert.vercel.app`.
  - **Backend (Render):** auto-builds `backend/`, runs `npm run migrate:latest && npm start`, and verifies `/api/health`.

---

## 10. Test Report

Full generated metrics, combined unit+integration coverage (`84.03%` statements, `64.94%` branches, `84.55%` functions, `85.52%` lines), 3 consecutive stress stability runs, security checklist, and `npm audit` findings are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).

| Suite | Suites / Files | Tests | Passed | Failed |
|---|---:|---:|---:|---:|
| Backend Unit | 24 | 110 | 110 | 0 |
| Backend Integration | 9 | 45 | 45 | 0 |
| Backend Security & Fuzz | 2 | 8 | 8 | 0 |
| Backend Stress (Run 3) | 2 | 16 | 16 | 0 |
| Frontend (Vitest) | 15 | 38 | 38 | 0 |

---

## 11. Screenshots

| View | File | Status |
|---|---|---|
| Login Page | `docs/screenshots/login.png` | TODO: add screenshot |
| Events List | `docs/screenshots/events-list.png` | TODO: add screenshot |
| Event Filters | `docs/screenshots/events-filters.png` | TODO: add screenshot |
| Booking Modal | `docs/screenshots/book-modal.png` | TODO: add screenshot |
| My Bookings | `docs/screenshots/my-bookings.png` | TODO: add screenshot |
| Admin Dashboard | `docs/screenshots/admin-dashboard.png` | TODO: add screenshot |
| Admin Event Form | `docs/screenshots/admin-event-form.png` | TODO: add screenshot |
| Document Import Review | `docs/screenshots/import-review.png` | TODO: add screenshot |
| Mobile View (360px) | `docs/screenshots/mobile-view.png` | TODO: add screenshot |

---

## 12. Project Structure

```text
EventTicketBookingSystem/
├── .github/workflows/       # GitHub Actions CI pipeline (ci.yml)
├── backend/
│   ├── migrations/          # Knex schema & index migrations
│   ├── scripts/             # generateTestReport.ts
│   ├── src/
│   │   ├── config/          # env.ts (Zod), db.ts (Knex)
│   │   ├── controllers/     # Thin HTTP handlers
│   │   ├── errors/          # AppError hierarchy
│   │   ├── middlewares/     # auth, validate, errorHandler, notFound, importUpload
│   │   ├── models/          # PostgreSQL/Knex repositories
│   │   ├── routes/          # Express routers
│   │   ├── seeds/           # seedAdmin, seedDemo (--count)
│   │   ├── services/        # Business rules + extraction/GeminiDocumentExtractor
│   │   ├── utils/           # clock, cursor, money, transaction, asyncHandler
│   │   ├── app.ts           # createApp factory
│   │   ├── container.ts     # Composition root
│   │   └── server.ts        # Process entrypoint
│   └── tests/               # unit/, integration/, stress/, security/, helpers/
├── frontend/
│   └── src/
│       ├── api/             # Axios httpClient & API modules
│       ├── components/      # ui/, layout/, events/, bookings/, admin/
│       ├── context/         # AuthContext
│       ├── hooks/           # React Query & infinite scroll hooks
│       ├── pages/           # Route pages
│       ├── routes/          # AppRoutes, ProtectedRoute, AdminRoute
│       ├── types/           # TypeScript contracts
│       └── utils/           # Pure formatting, QR/PDF, virtualList, infiniteCache
├── docs/
│   ├── samples/             # sample-events.pdf
│   ├── screenshots/         # UI screenshot placeholders
│   ├── test-reports/        # Raw Jest/Vitest JSON + stress-metrics.json
│   └── TEST_REPORT.md       # Generated hardening report
├── prompts/                 # Raw AI prompt exports (user-managed)
└── scripts/                 # generateSamplePdf.mjs
```

---

## 13. Security Considerations & Known Limitations

- **Token storage:** JWTs are stored in `localStorage` for SPA simplicity; in production, pair with a strict CSP and short token TTL or migrate to `HttpOnly` cookies.
- **No rate limiting:** Express rate limiting is not enabled on `/api/auth/*` or `/api/events/*/book`.
- **No refresh tokens:** Users re-authenticate when the JWT expires.
- **Idempotency key retention:** `idempotency_keys` rows are not automatically purged on a TTL schedule yet.
- **Dual pagination modes:** Offset (`page`/`limit`) and keyset (`cursor`/`limit`) coexist for backward compatibility with `AdminPage` and legacy clients.
- **Dependency audit (`npm audit --omit=dev`):** `0` production vulnerabilities in both backend and frontend (`zod` upgraded to `^4.6.7`, verified in [docs/TEST_REPORT.md](docs/TEST_REPORT.md)).

---

## 14. My AI Usage

### Tools & Roles
- **Antigravity (Implementation Agent):** Used for TDD implementation, test writing, debugging, and refactoring across Phases 1–5; commits carry the `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>` trailer.
- **Claude (Architecture Reviewer & Prompt Author):** Used by the developer to author phase specifications and review architecture/process compliance.
- **Google Gemini (`@google/genai`, `gemini-3.5-flash-lite`):** A **runtime product feature** used by admins to parse uploaded PDF/image schedules into structured event rows (completely separate from development-time AI; mocked/stubbed in all tests).

### Workflow & Real Examples Where Tests Caught Issues
- **TDD Compliance (Honest Audit):** Strict test-first (`test:` commit preceding `feat:`/`fix:`) was followed for the core foundation/API phases, check-in/CSV endpoints, PDF/ICS utilities, Gemini document import, cursor pagination, `VirtualInfiniteList`, `Idempotency-Key`, DB safety guard, and hardening suites. Initial admin analytics (`18b9604`), image uploads (`c7603f5`), OTP/Brevo email (`322f97a`), and UI polish modals had tests added after implementation.
- **Microsecond cursor precision (`e0245f6`):** Integration tests in `cursorPagination.test.ts` caught that page 1 cursors built from JS `Date.toISOString()` truncated PostgreSQL microsecond timestamps, causing duplicate/skipped rows; fixed by selecting `to_char(... AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')` as `sort_key`.
- **Soft-delete seat math invariant (`c80cda1`):** Stress scenario 8 (`Book vs delete race`) exposed that `EventModel.softDelete` left `seats_available` decremented after cancelling confirmed bookings; fixed by restoring `seats_available = total_seats` in `softDelete`.
- **Security edge cases (`fb36d09`):** `security.test.ts` exposed that a JWT with a non-UUID `sub` triggered a Postgres `22P02` `400` instead of `401`, and `\u0000` null bytes triggered a Postgres `22021` `500`; fixed in `auth.ts`, `validate.ts`, `errorHandler.ts`, and `event.validator.ts`.
- **Upload magic bytes, check-in race, and OTP clock (`58a7e3e`):** `hardeningVerify.test.ts` exposed that `UploadController` trusted `Content-Type` without checking magic bytes, `AdminModel.markCheckedIn` lacked an atomic `checked_in_at IS NULL` guard under 20 concurrent check-ins, and `OtpService` used wall-clock `jwt.verify` instead of the injected `Clock`.

<!-- TODO(Samarth): personal reflection on how AI impacted my workflow -->
- *Prompts to reflect on:*
  - How did strict TDD (writing failing tests before implementation) change how much you trusted AI-generated code?
  - Which real bug caught by the hardening tests gave you the most confidence in the system?
  - Where did you have to steer or constrain the AI to match your architecture?

---

## 15. Submission Checklist

- [ ] `prompts/` folder contains raw AI chat exports
- [ ] Every commit includes the `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>` trailer
- [ ] No secrets, `.env`, or credentials committed in git history
- [ ] Fresh repository with original commit history
- [ ] All UI screenshots added under `docs/screenshots/`
