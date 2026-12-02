# Task-Flow — Task Management & Real-Time Time Tracking

Task-Flow is a full-stack productivity application where authenticated users manage tasks, track live work sessions with a persistent timer, review and adjust time logs, inspect timezone-aware daily and weekly productivity summaries, receive in-app task reminders, and optionally refine rough task notes using Google Gemini AI.

> **Live App:** https://taskflow-app-workspace.vercel.app  
> **API Health Check:** https://task-flow-api-server.vercel.app/api/v1/health

---

## Key Features

- **Public SaaS Landing Page (`/`):** Product overview, interactive workspace preview, workflow guide, benefits, FAQ accordion, and direct entry to `/login`, `/signup`, and `/dashboard`.
- **Authentication & Data Isolation:** Secure signup, login, logout, password visibility toggle, duplicate-email signup protection, and JWT session persistence via Supabase Auth, verified independently by the Express API (`req.user.id` scoping across every endpoint).
- **Task Management:** Create, filter, search, sort, paginate, edit, soft-delete, and transition task statuses (`PENDING`, `IN_PROGRESS`, `COMPLETED`).
- **AI Task Assistant *(Optional)*:** Convert natural-language notes (e.g., `"follow up with designer"`) into a structured title and description via server-side Gemini API before saving.
- **Real-Time Time Tracking:** One active timer per user enforced both transactionally and via a PostgreSQL partial unique index (`time_logs_one_active_per_user_idx`). Elapsed time is derived from UTC database timestamps (`startedAt`), surviving browser refreshes and server restarts.
- **Time Logs:** View session history, filter by task or date range, edit completed intervals (with overlap detection and active-session immutability), and delete completed sessions.
- **Daily Dashboard & Weekly Analytics:** Timezone-aware (`UserSettings.timezone`) daily summaries and 7-day / 30-day Recharts visualizations with midnight-crossing session clipping.
- **Reminders & In-App Notifications:** Schedule task reminders promoted into in-app notifications via request-time promotion (serverless/Vercel) and a 60-second background sweeper (local server), with unread badge and mark-read actions.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide React |
| **Backend** | Node.js 22, Express, TypeScript, Zod, Helmet, CORS, `express-rate-limit`, `jose` (JWT/JWKS), `@google/genai`, `date-fns` + `@date-fns/tz` |
| **Database & ORM** | Supabase PostgreSQL, Prisma ORM |
| **Authentication** | Supabase Auth |
| **Testing** | Vitest, Supertest, React Testing Library, Playwright |
| **Deployment** | Vercel (Frontend & Backend Serverless API), Supabase (DB + Auth) |

---

## System Architecture

```mermaid
flowchart LR
  UI["React + Vite SPA (Vercel)"] -->|Signup / Login / Refresh| Auth["Supabase Auth"]
  UI -->|HTTPS + Bearer JWT /api/v1/*| API["Express + TypeScript API (Vercel)"]
  API -->|Verifies JWT via JWKS / Secret| Auth
  API -->|Prisma ORM| DB["Supabase PostgreSQL"]
  API -->|POST /ai/tasks/suggest| AI["Google Gemini API"]
```

- **Modular Monolith Backend:** Organized into domain modules (`users`, `tasks`, `time-tracking`, `time-logs`, `dashboard`, `analytics`, `reminders`, `notifications`, `ai`), each separated into `routes`, `controller`, `service`, `validation`, and `types`.
- **Database Schema:** Six core models (`User`, `UserSettings`, `Task`, `TimeLog`, `Reminder`, `Notification`) with soft deletes on `Task`, UTC `TIMESTAMPTZ` columns, and PostgreSQL check constraints.

For deeper technical details, refer to:
- [PROJECT_ROADMAP.md](./PROJECT_ROADMAP.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)
- [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md)
- [docs/DEVELOPMENT_ROADMAP.md](./docs/DEVELOPMENT_ROADMAP.md)
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)

---

## Local Development Setup

### Prerequisites

- Node.js `>= 20` (developed on `v22.19.0`) and `npm`
- A [Supabase](https://supabase.com/) project (PostgreSQL database + Auth enabled)
- *(Optional)* A [Google AI Studio](https://aistudio.google.com/) Gemini API key for AI task suggestions

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/Kartik-Raut-12/Task-Flow.git
cd Task-Flow

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment Variables

Copy the example environment templates and fill in your credentials:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

#### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | Yes | `development` or `production` |
| `PORT` | Yes | API port (default `4000`) |
| `ALLOWED_ORIGINS` | Yes | Comma-separated frontend origins (e.g. `http://localhost:5173`) |
| `DATABASE_URL` | Yes | Supabase PostgreSQL pooled connection string |
| `DIRECT_URL` | Yes | Supabase PostgreSQL direct connection string (for Prisma migrations) |
| `SUPABASE_URL` | Yes | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_JWT_SECRET` | Optional | Legacy HS256 JWT secret (used alongside JWKS verification) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key (returns `503 AI_UNAVAILABLE` when unset) |
| `GEMINI_MODEL` | Optional | Gemini model ID (defaults to `gemini-flash-lite-latest`) |

#### Frontend (`frontend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend API base URL (e.g. `http://localhost:4000/api/v1`) |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase public anon key |

### 3. Apply Database Migrations & Seed

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
npx prisma db seed   # Optional demo data for demo@taskflow.local
```

### 4. Start Development Servers

Run in two separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:4000)
cd backend
npm run dev

# Terminal 2 — Frontend SPA (http://localhost:5173)
cd frontend
npm run dev
```

Verify API health at `http://localhost:4000/api/v1/health`.

---

## Running Tests & Quality Checks

### Backend (Unit + Live PostgreSQL Integration Tests)

```bash
cd backend
npm run typecheck
npm run lint
npm run build
npm test
```

### Frontend (Typecheck, Lint, Build, React Testing Library, Playwright E2E)

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
npm test

# End-to-End Playwright test (runs against Vite preview with mocked API/Auth)
# On Windows with Edge installed: PW_CHANNEL=msedge npx playwright test
npm run test:e2e
```

---

## Deployment Summary

Pre-configured Vercel deployment files are included in the repository:
- **Backend (Vercel Express):** [backend/vercel.json](./backend/vercel.json) compiles TypeScript (`dist/app.js`) via `npm run build` and [backend/app.mjs](./backend/app.mjs) exports the compiled Express API for Vercel (`rootDir: backend`).
- **Frontend (Vercel):** [frontend/vercel.json](./frontend/vercel.json) configures SPA client-side route rewrites to `/index.html`.

Follow [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for the exact step-by-step production checklist (Supabase Auth redirect URLs, CORS origins, and post-deploy smoke tests).
