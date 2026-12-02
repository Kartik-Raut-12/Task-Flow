# System Architecture — Task-Flow

**Status:** Finalized (Phase 0)  
**Architecture Style:** Modular Monolith (REST API + Feature-Based SPA)  
**Primary Sources:** [Assignment-Details.md](../Assignment-Details.md), [PROJECT_ROADMAP.md](../PROJECT_ROADMAP.md)

---

## 1. Approved Architectural Decisions

The following Phase 0 decisions are locked and govern all subsequent implementation phases:

| # | Decision Area | Approved Choice | Key Consequence |
|---|---|---|---|
| 1 | **Task Deletion** | **Soft delete** (`deletedAt` timestamp) | Deleted tasks are hidden from active task lists and cannot start new timers, but historical `TimeLog` entries and time totals remain intact. |
| 2 | **Timer Concurrency** | **One active timer per user** | Enforced both in service transactions and at the PostgreSQL level via a partial unique index on `time_logs (user_id) WHERE ended_at IS NULL`. |
| 3 | **Completed Tasks** | **Cannot track time unless reopened** | Starting a timer on a `COMPLETED` task fails with `409 TASK_COMPLETED`. Marking a task `COMPLETED` while its timer is running fails with `409 ACTIVE_TIMER_RUNNING` until stopped. |
| 4 | **Reminders & Notifications** | **In-app notifications only** | Due `Reminder` rows promote to `Notification` rows stored in PostgreSQL; no external email/SMS delivery. |
| 5 | **AI Integration** | **Google Gemini API** (server-side only) | `POST /api/v1/ai/tasks/suggest` calls Gemini using a backend `GEMINI_API_KEY` and returns draft title/description for user review before saving. |

---

## 2. High-Level System Topology

```text
+-----------------------------------+        HTTPS + Bearer JWT        +------------------------------------+
|       Frontend SPA (Vercel)       | -------------------------------> | Backend REST API (Vercel API)      |
| React + TypeScript + Vite         |                                  | Node.js + Express + TypeScript     |
| Tailwind CSS + TanStack Query     | <------------------------------- | /api/v1/*                          |
+-----------------------------------+           JSON Responses         +------------------------------------+
         |                                                                       |                |
         | Signup / Login / Refresh                                              | Prisma ORM     | Gemini SDK
         v                                                                       v                v
+-----------------------------------+                                  +------------------+  +--------------+
|      Supabase Auth (JWT/JWKS)     | <--- Backend verifies JWTs ----- | Supabase         |  | Google       |
+-----------------------------------+                                  | PostgreSQL       |  | Gemini API   |
                                                                       +------------------+  +--------------+
```

### Key Architectural Boundaries

1. **Strict Backend Data Boundary:** The React frontend communicates with Supabase **only** for authentication (signup, login, logout, session refresh). All application data (`Task`, `TimeLog`, `Reminder`, `Notification`, `UserSettings`, analytics) flows strictly through the Express REST API (`/api/v1`).
2. **Backend-Enforced Authorization:** Because Prisma connects to PostgreSQL using server credentials, the Express API independently verifies Supabase JWTs and scopes every read/write query using `req.user.id` derived exclusively from the verified token claims (`sub`). User IDs in request bodies or query strings are never trusted for ownership.
3. **Modular Monolith:** All domain modules live in one Express codebase and deploy as one service, avoiding microservice network overhead while keeping domain boundaries clean and testable.

---

## 3. Backend Architecture (`backend/`)

### 3.1 Folder Structure

```text
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── config/
│   │   ├── env.ts              # Zod-validated environment configuration
│   │   ├── database.ts         # Singleton PrismaClient instance
│   │   └── gemini.ts           # Gemini client configuration
│   ├── middlewares/
│   │   ├── authenticate.ts     # Supabase JWT verification + lazy user provisioning
│   │   ├── validate.ts         # Zod middleware for body, query, and params
│   │   ├── rate-limiter.ts     # Global & AI-specific rate limiting
│   │   ├── error-handler.ts    # Centralized AppError -> HTTP response mapper
│   │   └── not-found.ts        # 404 handler for unknown routes
│   ├── modules/
│   │   ├── users/              # Profile + UserSettings (timezone/preferences)
│   │   ├── tasks/              # Task CRUD, status transitions, soft delete
│   │   ├── time-tracking/      # Start, stop, active timer retrieval
│   │   ├── time-logs/          # Completed log listing, editing, deletion
│   │   ├── dashboard/          # Daily summary (timezone-aware)
│   │   ├── analytics/          # Weekly summary & productivity breakdown
│   │   ├── reminders/          # Reminder CRUD & due-reminder promotion
│   │   ├── notifications/      # In-app notification feed & read-state updates
│   │   └── ai/                 # Gemini task title & description suggestion
│   ├── utils/
│   │   ├── app-error.ts        # Typed domain/HTTP error classes
│   │   ├── async-handler.ts    # Express async wrapper
│   │   ├── date-range.ts       # IANA timezone day/week UTC boundary & overlap helpers
│   │   └── logger.ts           # Structured logger (redacting auth headers/secrets)
│   ├── types/
│   │   └── express.d.ts        # Augments Express.Request with req.user
│   ├── app.ts                  # Express app wiring (Helmet, CORS, routes, errors)
│   └── server.ts               # HTTP server bootstrap, reminder scheduler, graceful shutdown
├── tests/
│   ├── unit/
│   └── integration/
├── .env.example
├── package.json
└── tsconfig.json
```

### 3.2 Layering Rules Inside Each Module

Each domain module follows `<domain>.routes.ts`, `<domain>.controller.ts`, `<domain>.service.ts`, `<domain>.validation.ts`, and `<domain>.types.ts`:

- **Routes:** Bind HTTP verb + path, `authenticate`, `validate(schema)`, and controller handler. No business logic.
- **Controllers:** Extract validated `req.user.id`, `req.params`, `req.query`, `req.body`, invoke the service, and format standard JSON responses. No direct Prisma calls.
- **Services:** Own all business rules, ownership assertions, state transitions, and Prisma queries/transactions. Throw typed `AppError` instances (`400`, `403`, `404`, `409`, etc.).
- **Validation:** Define Zod schemas for request `body`, `query`, and `params`.
- **Cross-Module Dependencies:** Modules communicate through exported service functions (e.g., `reminders.service` creates notifications or delegates cleanly) rather than bypassing business rules via raw cross-module mutations.

---

## 4. Frontend Architecture (`frontend/`)

### 4.1 Folder Structure

```text
frontend/
├── public/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── ui/                 # Reusable primitives (Button, Input, Modal, Badge, Card)
│   │   ├── layout/             # AppShell, Sidebar, TopBar, NotificationBell, ActiveTimerBar
│   │   └── common/             # EmptyState, ErrorBanner, ConfirmDialog, LoadingSkeleton
│   ├── features/
│   │   ├── auth/               # Login, Signup, AuthContext, ProtectedRoute
│   │   ├── dashboard/          # Daily summary cards, today's tasks, recent activity
│   │   ├── tasks/              # Task list, filters, TaskFormModal, AI suggestion widget
│   │   ├── time-tracking/      # LiveTimerContext/hook, Start/Stop controls, elapsed ticker
│   │   ├── time-logs/          # Session history table, manual edit/delete modal
│   │   ├── analytics/          # Weekly summary, Recharts visualizations
│   │   ├── reminders/          # Reminder creation/management + notification popover
│   │   └── settings/           # User profile & IANA timezone selector
│   ├── hooks/                  # Shared hooks (useDebounce, useDocumentTitle, etc.)
│   ├── lib/
│   │   ├── api-client.ts       # Fetch/Axios wrapper attaching Supabase Bearer token
│   │   ├── supabase.ts         # Supabase Auth client initialization
│   │   ├── query-client.ts     # TanStack Query client defaults
│   │   └── time.ts             # Duration formatting (HH:MM:SS) & timezone helpers
│   ├── routes/                 # React Router route definitions
│   ├── types/                  # Shared TypeScript DTO interfaces matching /api/v1
│   ├── App.tsx
│   └── main.tsx
├── .env.example
├── package.json
└── tsconfig.json
```

### 4.2 State Management Strategy

- **Server State (TanStack Query):** All REST resources (`tasks`, `activeTimer`, `timeLogs`, `dailyDashboard`, `weeklyAnalytics`, `reminders`, `notifications`, `userProfile`) live in TanStack Query caches with explicit cache invalidation on mutations (e.g., stopping a timer invalidates `activeTimer`, `tasks`, `timeLogs`, `dailyDashboard`, and `weeklyAnalytics`).
- **Auth State (React Context + Supabase Listener):** `supabase.auth.onAuthStateChange` keeps the active session token synchronized; `api-client.ts` injects the current `access_token` on every request and handles `401` by refreshing or redirecting to login.
- **UI State (Local React State):** Modals, filter inputs, and sidebar collapse state stay local or in lightweight UI context—no Redux.

---

## 5. Authentication & First-Login Provisioning Flow

1. User registers or logs in via `@supabase/supabase-js` in the React frontend.
2. Supabase Auth returns a session containing a signed JWT (`access_token`) with `sub` (UUID) and `email`.
3. Frontend attaches `Authorization: Bearer <access_token>` to every `/api/v1/*` request.
4. Express `authenticate` middleware:
   - Extracts and verifies the JWT signature, issuer (`SUPABASE_URL/auth/v1`), and expiration (`exp`) using Supabase's JWKS endpoint (via `jose`, with optional `SUPABASE_JWT_SECRET` HS256 fallback if using legacy Supabase signing).
   - Rejects missing, malformed, or expired tokens with `401 UNAUTHORIZED`.
   - Sets `req.user = { id: payload.sub, email: payload.email }`.
   - Ensures a matching `User` and `UserSettings` row exist in PostgreSQL (`ensureUserProvisioned` using upsert/cached lookup so first-time logins never fail foreign-key constraints).
5. On `403` vs `404` for ownership checks:
   - Resource queries filter by `{ id, userId: req.user.id }` (or verify `record.userId === req.user.id`). If missing or owned by another user, return `404 NOT_FOUND` so resource existence across accounts is not leaked.

---

## 6. Critical Mechanics & Invariants

### 6.1 Real-Time Timer Architecture

- **No Server `setInterval` Timers:** The backend never holds timer state in memory.
- **Start (`POST /api/v1/time-tracking/start`):**
  1. Executes inside a Prisma transaction (`$transaction`).
  2. Verifies task exists, belongs to `req.user.id`, `deletedAt IS NULL`, and `status !== 'COMPLETED'`.
  3. Checks no active `TimeLog` (`endedAt IS NULL`) exists for `req.user.id`.
  4. Inserts `TimeLog` with `startedAt = new Date()` (UTC), `endedAt = null`, `durationSeconds = null`.
  5. If the task status is `PENDING`, automatically transitions it to `IN_PROGRESS`.
  6. Database partial unique index (`time_logs_one_active_per_user_idx`) acts as the final concurrency guard against simultaneous double-clicks, mapped to `409 ACTIVE_TIMER_EXISTS`.
- **Live Display:**
  - Frontend fetches `GET /api/v1/time-tracking/active` on app boot/refresh and stores `startedAt`.
  - A 1-second UI tick computes `elapsedSeconds = Math.max(0, Math.floor((Date.now() - Date.parse(startedAt)) / 1000))`.
  - Refreshing the browser or restarting the backend preserves exact elapsed time.
- **Stop (`POST /api/v1/time-tracking/stop`):**
  1. Executes inside a Prisma transaction.
  2. Finds the user's active `TimeLog` (`endedAt IS NULL`). Returns `404 NO_ACTIVE_TIMER` if none.
  3. Sets `endedAt = new Date()` (UTC) and computes `durationSeconds = Math.max(1, Math.round((endedAt - startedAt) / 1000))` (or `>= 0` if stopped within the same second).
  4. Updates and returns the completed log and updated task total.

### 6.2 Time Log Editing & Non-Overlapping Sessions

- Active logs (`endedAt === null`) **cannot** be edited or deleted (`409 ACTIVE_TIMER_IMMUTABLE`).
- Completed logs edited via `PATCH /api/v1/time-logs/:id` must satisfy:
  - `startedAt < endedAt`
  - `endedAt <= now()` (no future sessions)
  - The interval `[startedAt, endedAt)` must **not overlap** any other `TimeLog` for the same user (`other.startedAt < newEndedAt AND (other.endedAt > newStartedAt OR other.endedAt IS NULL)`). Violations return `409 TIME_LOG_OVERLAP`.
  - `durationSeconds` is always recomputed by the server.

### 6.3 Timezone-Aware Daily & Weekly Summaries

- `UserSettings.timezone` stores a valid IANA timezone (default `'UTC'`; users can update it in Settings, and the frontend can auto-suggest the browser's `Intl.DateTimeFormat().resolvedOptions().timeZone` on initial setup).
- For any target local date (`YYYY-MM-DD`) or 7-day window in the user's timezone:
  1. Compute exact UTC bounds `[utcStart, utcEnd)`.
  2. Query all user `TimeLog` rows overlapping `[utcStart, utcEnd)`.
  3. Clip each session's `[startedAt, endedAt ?? now)` to `[utcStart, utcEnd)` so sessions crossing midnight allocate the exact seconds belonging to each local day.
  4. Include time logs whose parent task has `deletedAt !== null` in total tracked seconds (tagged `isTaskDeleted: true`) so historical time records remain accurate.

### 6.4 Reminder Scheduling & In-App Notifications

- Because the backend runs on serverless functions (Vercel) in production (or an optional standalone Express process in local development), in-process intervals do not run between serverless requests. To keep in-app reminders reliable without adding a separate worker microservice:
  1. **Request-Time Sweeper:** `GET /api/v1/notifications` and `GET /api/v1/reminders` execute `promoteDueReminders(req.user.id)` before querying, guaranteeing due reminders are materialized on the user's poll or page load.
  2. **Local Process Sweeper:** When running the standalone HTTP server ([server.ts](../backend/src/server.ts)), an interval runs every 60 seconds to promote due `PENDING` reminders (`remindAt <= now()`) into `Notification` records (`status` -> `TRIGGERED`, `triggeredAt = now()`).
  3. **Idempotency:** Promotion updates `WHERE id = ... AND status = 'PENDING'` inside a transaction and `Notification.reminderId` carries a unique constraint, preventing duplicate notifications under concurrent sweeps.

### 6.5 AI Task Suggestion (`POST /api/v1/ai/tasks/suggest`)

- Uses `@google/genai` on the backend with `GEMINI_API_KEY`.
- Enforces strict input limits (3–500 chars), a dedicated per-user rate limit (e.g., 15 requests/minute), an 8-second upstream timeout, and structured JSON output (`{ title, description }`).
- **Never writes to the database** — the frontend displays the suggestion in the Task modal so the user can accept, edit, or discard it before calling `POST /api/v1/tasks`.
- If `GEMINI_API_KEY` is absent or the Gemini API errors/times out, returns `503 AI_UNAVAILABLE` so manual task creation continues uninterrupted.

---

## 7. Security & Observability Controls

- **HTTP Hardening:** `helmet()`, strict `cors({ origin: ALLOWED_ORIGINS })`, JSON body size limit (`100kb`), and `express-rate-limit` (stricter limits on `/ai/*`).
- **Input Validation:** Every `params`, `query`, and `body` parsed through Zod before reaching controllers; unknown fields stripped or rejected.
- **No Sensitive Logging:** Logger redacts `authorization`, `cookie`, and environment secrets.
- **Health Check:** `GET /api/v1/health` verifies Express availability and optionally checks database connectivity (`prisma.$queryRaw\`SELECT 1\``).

---

## 8. Testing & Deployment Strategy

- **Backend Unit & Integration Tests:** Vitest + Supertest covering JWT rejection, cross-user isolation (`User A` vs `User B`), task state rules, single-active-timer concurrency, overlap rejection, timezone midnight clipping, and reminder promotion idempotency.
- **Frontend Tests:** Vitest + React Testing Library for core forms, timer UI rendering, and state transitions.
- **End-to-End Tests:** Playwright validating the complete journey (Register -> Login -> Create Task -> Start Timer -> Reload Browser -> Stop Timer -> View Time Logs -> Check Daily Summary -> Logout).
- **Hosting:**
  - Frontend: **Vercel** (`VITE_API_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)
  - Backend: **Vercel Serverless** (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_JWT_SECRET`, `ALLOWED_ORIGINS`, `GEMINI_API_KEY`)
  - Database & Auth: **Supabase** (PostgreSQL + Auth redirect URLs configured for Vercel origin)
