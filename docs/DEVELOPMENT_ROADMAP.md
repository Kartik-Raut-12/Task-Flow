# Development Roadmap & Phase Gates — Task-Flow

This document operationalizes the phases defined in [PROJECT_ROADMAP.md](../PROJECT_ROADMAP.md) with concrete deliverables and verification gates before advancing from one phase to the next.

---

## Phase 0 — Requirement & Architecture Finalization ✅ *Completed*

- [x] Finalize functional/non-functional requirements & business rules ([PROJECT_ROADMAP.md](../PROJECT_ROADMAP.md))
- [x] Approve all 5 core architectural decisions (Soft delete, 1 active timer/user, lock completed tasks, in-app reminders, Gemini API)
- [x] Finalize system architecture ([ARCHITECTURE.md](./ARCHITECTURE.md))
- [x] Finalize database schema & PostgreSQL constraints ([DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md))
- [x] Finalize `/api/v1` REST contracts ([API_DOCUMENTATION.md](./API_DOCUMENTATION.md))

---

## Phase 1 — Project Initialization ✅ *Completed*

- **Scope:**
  - Initialize `backend/` (Node.js + Express + TypeScript + Vitest + ESLint/Prettier)
  - Initialize `frontend/` (Vite + React + TypeScript + Tailwind CSS + React Router + TanStack Query)
  - Add `.gitignore`, `.env.example` files, and `GET /api/v1/health`
- **Verification Gate:** Both `frontend` and `backend` build, type-check, and start cleanly locally; `GET /api/v1/health` returns `200`.

## Phase 2 — Database & Prisma Setup ✅ *Completed*

- **Scope:**
  - Connect Supabase PostgreSQL (`DATABASE_URL` + `DIRECT_URL`)
  - Implement `backend/prisma/schema.prisma` per [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md)
  - Create initial migration + custom partial unique index and `CHECK` constraints
  - Generate Prisma Client and seed script (`prisma/seed.ts`)
- **Verification Gate:** Migration applies cleanly; `GET /api/v1/health` reports `database: "connected"`; partial unique index rejects duplicate active `TimeLog` inserts in DB test.

## Phase 3 — Authentication & User Isolation ✅ *Completed*

- **Scope:**
  - Configure Supabase Auth in frontend (`supabase.ts`, `AuthContext`, Login/Signup pages with password visibility toggle and duplicate-email signup protection, `ProtectedRoute`)
  - Implement Express `authenticate` middleware (JWT verification + `ensureUserProvisioned` with normalized email uniqueness checks)
  - Implement `users` module (`GET/PATCH /users/me`, `GET/PATCH /settings`)
- **Verification Gate:** Unauthenticated requests return `401`; expired/forged tokens return `401`; valid Supabase user auto-provisions `User` + `UserSettings` once; duplicate-email signups are rejected cleanly; `User A` cannot access `User B` data.

## Phase 4 — Frontend Foundation ✅ *Completed*

- **Scope:**
  - Build `AppShell`, responsive sidebar/header, `api-client.ts`, TanStack Query setup, reusable UI primitives (`Button`, `Input`, `Modal`, `Badge`, `Card`, `EmptyState`)
- **Verification Gate:** Authenticated navigation works across desktop and mobile viewports; type-check and lint pass.

## Phase 5 — Task Management ✅ *Completed*

- **Scope:**
  - Backend `tasks` module (`POST/GET/PATCH/DELETE /tasks`) with Zod validation, pagination, search/filters, and soft delete
  - Frontend task list, create/edit modal, status controls, delete confirmation
- **Verification Gate:** Integration tests verify CRUD, invalid status rejection, soft-delete hiding, and cross-user isolation (`404`).

## Phase 6 — Time Tracking (Critical) ✅ *Completed*

- **Scope:**
  - Backend `time-tracking` module (`POST /start`, `POST /stop`, `GET /active`) with transactional single-timer enforcement and `COMPLETED` task guard
  - Frontend persistent active-timer bar + task-row Start/Stop buttons + live 1-second counter derived from UTC `startedAt`
- **Verification Gate:** Integration tests cover concurrent Start conflict (`409`), completed task rejection (`409`), pending -> in-progress auto-transition, and accurate server duration; browser refresh preserves running elapsed time.

## Phase 7 — Time Logs ✅ *Completed*

- **Scope:**
  - Backend `time-logs` module (`GET`, `PATCH`, `DELETE`) with active-log immutability (`409`) and overlap detection (`409`)
  - Frontend time-log history view with date/task filtering and edit/delete modals
- **Verification Gate:** Editing/deleting an active log fails with `409`; overlapping edit intervals fail with `409`; task totals reflect edits/deletions immediately.

## Phase 8 — Dashboard & Daily Summary ✅ *Completed*

- **Scope:**
  - Backend `dashboard` module (`GET /dashboard/daily`) with IANA timezone conversion and midnight session clipping
  - Frontend Daily Dashboard page showing tasks worked on today, total tracked time, goal progress, and pending/in-progress/completed counts
- **Verification Gate:** Unit/integration tests verify midnight-crossing sessions and non-UTC timezones (e.g., `Asia/Kolkata`, `America/New_York`) attribute seconds to the exact local calendar day.

## Phase 9 — AI Integration (Gemini) ✅ *Completed*

- **Scope:**
  - Backend `ai` module (`POST /ai/tasks/suggest`) using `@google/genai`, rate limiting, and `503` fallback
  - Frontend "Refine with AI" button inside task creation flow with editable preview before saving
- **Verification Gate:** Mocked unit/integration tests verify structured output, validation, rate limit, and graceful fallback when AI is unavailable.

## Phase 10 — Analytics & Weekly Summaries ✅ *Completed*

- **Scope:**
  - Backend `analytics` module (`GET /analytics/weekly`, `GET /analytics/productivity`)
  - Frontend Analytics view with Recharts daily bar/area chart and task distribution chart
- **Verification Gate:** Weekly aggregation matches sum of clipped daily slices; charts render empty states gracefully.

## Phase 11 — Reminders & In-App Notifications ✅ *Completed*

- **Scope:**
  - Backend `reminders` & `notifications` modules + hybrid due-reminder sweeper (interval + request-time promotion)
  - Frontend reminder picker on tasks + Notification bell popover with unread badge & mark-read actions
- **Verification Gate:** Concurrent sweeps produce exactly one `Notification` per `Reminder`; soft-deleting a task dismisses its `PENDING` reminders.

## Phase 12 — Testing & QA ✅ *Completed*

- **Scope:** Full backend unit/Supertest suite (including Vercel serverless entrypoint health test and duplicate-email guards), frontend RTL tests (landing page, duplicate-email signup protection, password eye toggle, tasks/timer/logs/analytics/reminders), Playwright E2E suite (landing page -> login -> task -> start timer -> refresh -> stop timer -> time logs -> daily summary -> logout), security & responsive audit.
- **Verification Gate:** All Vitest, Supertest, and Playwright suites pass cleanly.

## Phase 13 — SaaS Landing Page & Public Routing ✅ *Completed*

- **Scope:**
  - Build modular light-themed SaaS landing page (`frontend/src/features/landing/`) at public route `/` with Navbar, Hero with interactive timer/dashboard preview, 6 Feature cards, interactive Product Preview, How It Works, Benefits, FAQ accordion, Final CTA, and Footer
  - Route authenticated dashboard to `/dashboard` and connect landing CTAs to existing `/login`, `/signup`, and `/dashboard` routes
- **Verification Gate:** Landing page renders cleanly across mobile, tablet, and desktop; RTL and E2E suites verify `/`, `/login`, `/signup`, and `/dashboard` guards.

## Phase 14 — Deployment & Final Delivery *(Configs & Docs Ready)*

- **Scope:**
  - Vercel deployment configs added ([backend/vercel.json](../backend/vercel.json), [backend/api/index.ts](../backend/api/index.ts), [frontend/vercel.json](../frontend/vercel.json), [DEPLOYMENT.md](./DEPLOYMENT.md)) with Supabase PostgreSQL + Auth
  - Comprehensive [README.md](../README.md) with architecture diagram, setup guide, env vars, testing, and deployment steps
  - Remaining user step: provision Vercel backend & frontend projects with production env vars, update Supabase Auth redirect URLs, and add the live Vercel URL to [README.md](../README.md)
