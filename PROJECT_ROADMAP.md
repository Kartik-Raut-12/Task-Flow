# **Professional Project Roadmap — Task & Time Tracking App**

Architecture planning

Phase-wise development

Antigravity workflow

We're going to approach this as a real-world software engineering project, not simply as an assignment where we start generating components and APIs immediately.

I'll take the role of a senior full-stack architect throughout the process. We'll make architectural decisions, understand why we're making them, finalize the design, and then implement it through controlled phases using **Google Antigravity**.

Our priorities will be:

1. Correct architecture before implementation.
2. Maintainable and scalable code without unnecessary complexity.
3. Strong authentication, authorization and data isolation.
4. Reliable time-tracking logic.
5. Clean frontend and backend separation.
6. Testable, deployable code.
7. Professional Git history and documentation.

## **1. Project overview**

**Project:** Task and Time Tracking App

**Primary objective:** Build a full-stack productivity application where authenticated users can manage their tasks, track working sessions, and analyze their daily and weekly productivity.

### **Final feature scope**

We'll divide features into functional modules.

| Module          | Features                                        |
| --------------- | ----------------------------------------------- |
| Authentication  | Signup, login, logout, session persistence      |
| Dashboard       | Overview, productivity metrics, recent activity |
| Task management | Create, view, edit, delete, status management   |
| AI assistance   | Generate task titles and descriptions           |
| Time tracking   | Start, stop, live timer, session history        |
| Time logs       | View, edit and delete time logs                 |
| Daily summary   | Daily productivity and task statistics          |
| Weekly summary  | Weekly productivity statistics                  |
| Analytics       | Charts and productivity trends                  |
| Reminders       | Task reminders and in-app notifications         |
| Settings        | User profile and preferences                    |

We'll implement the complete agreed scope, but prioritize core functionality before optional features.

# **2. Requirement analysis**

Before writing code, we need to convert the assignment into clear functional and technical requirements.

### **2.1 Functional requirements**

These describe what the application must do.

| ID    | Requirement                        | Priority |
| ----- | ---------------------------------- | -------- |
| FR-01 | Users can register and log in      | Critical |
| FR-02 | Users can manage their own tasks   | Critical |
| FR-03 | Users can change task statuses     | Critical |
| FR-04 | Users can start and stop timers    | Critical |
| FR-05 | Every tracking session is stored   | Critical |
| FR-06 | Users can view time logs           | Critical |
| FR-07 | Users can view daily summaries     | Critical |
| FR-08 | AI can improve task descriptions   | Optional |
| FR-09 | Users can view weekly summaries    | Bonus    |
| FR-10 | Users can view productivity charts | Bonus    |
| FR-11 | Users can configure reminders      | Bonus    |

### **2.2 Non-functional requirements**

These describe how the application should behave.

- **Security:** Users must never access another user's data.
- **Performance:** API responses and database queries should be efficient.
- **Reliability:** Timers must remain accurate after refreshing the browser.
- **Maintainability:** Code should have clearly separated responsibilities.
- **Scalability:** Architecture should allow new features without major restructuring.
- **Responsiveness:** UI should work on desktop, tablet and mobile.
- **Data consistency:** Time logs and task relationships must remain valid.

### **2.3 Important business rules**

We should finalize these before database design.

My proposed rules:

1. A user can have multiple tasks.
2. A task belongs to exactly one user.
3. A task can have multiple time-tracking sessions.
4. A user can have only one active timer at a time.
5. A completed task cannot be tracked unless reopened.
6. A timer must survive browser refreshes and backend restarts.
7. All task and time-log operations must verify ownership.
8. Daily and weekly summaries must respect the user's timezone.
9. Deleting a task should not silently destroy its historical time records.
10. An active timer cannot be manually edited or deleted.

These rules will drive our database constraints and backend logic.

# **3. System architecture**

Recommended architecture

I recommend a **modular monolith architecture**.

### **What does modular monolith mean?**

Instead of creating separate microservices for authentication, tasks, time tracking and analytics, we maintain one backend application divided into independent modules.

For this assignment, microservices would introduce unnecessary deployment, communication and maintenance complexity.

### **Proposed system architecture**

**Frontend application**

React + TypeScript + Vite + Tailwind CSS

Pages · Components · Hooks · API client · State

**Supabase Auth**

Signup · Login · Session · JWT issuance

**Backend application**

## **Express.js + TypeScript**

Auth middleware

Task module

Time tracking module

Time log module

Dashboard module

Analytics module

Reminder module

AI module

Routes · Controllers · Services · Validation

**Prisma ORM**

Database queries · Relationships · Transactions

**Supabase PostgreSQL**

Persistent application data

### **Why this architecture?**

- React handles presentation and user interactions.
- Supabase Auth handles identity and authentication.
- Express handles business logic and authorization.
- Prisma handles database access.
- PostgreSQL stores persistent application data.

**Important decision:** The frontend will not directly access application tables for task or time-log operations. It will communicate through our Express REST API.

Supabase Auth is a separate authentication service. Our Express backend will verify its access tokens using Supabase's JWT verification mechanism and will independently enforce authorization.

This provides a clean separation of responsibilities.

# **4. Database schema and relationships**

We'll use PostgreSQL with Prisma ORM.

I recommend starting with six primary database models.

### **Proposed database models**

| Model        | Responsibility               |
| ------------ | ---------------------------- |
| User         | Application user profile     |
| Task         | User-created tasks           |
| TimeLog      | Individual tracking sessions |
| Reminder     | Task reminders               |
| Notification | In-app notifications         |
| UserSettings | Timezone and preferences     |

### **4.1 Entity relationships**

**USER**

id · email · name · timezone

1 : N

**TASK**

id · userId · title · status

1 : N

**TIME LOG**

id · taskId · startedAt · endedAt

1 : 1

**USER SETTINGS**

userId · timezone · preferences

1 : N

**REMINDER**

id · userId · taskId · dueAt

Notifications will also have a one-to-many relationship with User.

### **4.2 Important schema decisions**

**User**

- ID will match the UUID of the Supabase Auth user.
- We won't store or manage passwords ourselves.
- User profile information will be maintained in our application database.

**Task**

Suggested fields:

- id
- userId
- title
- description
- status
- priority
- dueDate
- createdAt
- updatedAt
- deletedAt

**TimeLog**

Suggested fields:

- id
- userId
- taskId
- startedAt
- endedAt
- durationSeconds
- createdAt
- updatedAt

We will store timestamps in UTC and calculate durations on the server.

**Why both userId and taskId in TimeLog?**

This allows efficient user-scoped queries and makes ownership validation explicit. We'll also enforce that the task and time log belong to the same user.

### **4.3 Timer architecture**

This is one of the most important parts of the application.

We will not keep the actual timer running on the server using `setInterval()`.

Instead:

1. User clicks Start.
2. Backend creates an active time-log record.
3. Database stores `startedAt`.
4. Frontend displays a running counter.
5. User clicks Stop.
6. Backend records `endedAt` and calculates duration.
7. The completed session remains in the database.

Elapsed time:

\\[ Elapsed = CurrentTime - StartedAt \\]

The frontend counter is only a visual representation. The database timestamps are the source of truth.

We'll enforce one active timer per user using a PostgreSQL partial unique index, along with transactional start/stop operations. This also protects against simultaneous Start requests.

# **5. Backend architecture and folder structure**

We'll use a modular, layered backend structure.

I recommend the following:

```

backend/
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   ├── database.ts
│   │   └── supabase.ts
│   │
│   ├── middlewares/
│   │   ├── authenticate.ts
│   │   ├── validate.ts
│   │   ├── error-handler.ts
│   │   └── not-found.ts
│   │
│   ├── modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── tasks/
│   │   ├── time-logs/
│   │   ├── time-tracking/
│   │   ├── dashboard/
│   │   ├── analytics/
│   │   ├── reminders/
│   │   ├── notifications/
│   │   └── ai/
│   │
│   ├── utils/
│   ├── types/
│   ├── app.ts
│   └── server.ts
│
├── tests/
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json

```

Each business module will follow a consistent structure.

For example:

```

tasks/
├── task.routes.ts
├── task.controller.ts
├── task.service.ts
├── task.validation.ts
└── task.types.ts

```

### **Responsibilities**

| Layer       | Responsibility                     |
| ----------- | ---------------------------------- |
| Routes      | Define API endpoints               |
| Controllers | Handle HTTP requests and responses |
| Services    | Contain business logic             |
| Validation  | Validate incoming data             |
| Prisma      | Perform database operations        |

**Why this structure?**

Suppose we need to change how task creation works.

We should be able to update the task service without changing the routing or frontend unnecessarily.

This separation also makes unit testing easier.

# **6. Frontend architecture and folder structure**

We'll use a feature-based React architecture.

This is preferable to putting every component, hook and API function into a single large folder.

```

frontend/
│
├── public/
│
├── src/
│   ├── assets/
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   └── common/
│   │
│   ├── features/
│   │   ├── auth/
│   │   ├── dashboard/
│   │   ├── tasks/
│   │   ├── time-tracking/
│   │   ├── time-logs/
│   │   ├── analytics/
│   │   ├── reminders/
│   │   └── settings/
│   │
│   ├── hooks/
│   ├── lib/
│   │   ├── api-client.ts
│   │   ├── supabase.ts
│   │   └── utils.ts
│   │
│   ├── routes/
│   ├── types/
│   ├── context/
│   ├── App.tsx
│   └── main.tsx
│
├── .env.example
├── package.json
└── tsconfig.json

```

### **Recommended frontend libraries**

| Purpose       | Recommendation  |
| ------------- | --------------- |
| Routing       | React Router    |
| API requests  | TanStack Query  |
| Forms         | React Hook Form |
| Validation    | Zod             |
| Styling       | Tailwind CSS    |
| Charts        | Recharts        |
| Icons         | Lucide React    |
| Date handling | date-fns        |

These are recommendations, not additional mandatory architectural layers.

We should avoid adding Redux unless the application actually develops complex client-side state requirements. TanStack Query will manage server state, while React's built-in state and context will handle simpler UI state.

# **7. REST API design**

We'll use REST APIs with versioning.

Base URL:

`/api/v1`

### **Authentication**

Supabase Auth handles signup, login and logout. Our backend exposes an authenticated user/profile endpoint rather than duplicating Supabase's authentication system.

### **Task APIs**

| Method | Endpoint     | Purpose          |
| ------ | ------------ | ---------------- |
| POST   | `/tasks`     | Create task      |
| GET    | `/tasks`     | Get user's tasks |
| GET    | `/tasks/:id` | Get one task     |
| PATCH  | `/tasks/:id` | Update task      |
| DELETE | `/tasks/:id` | Delete task      |

### **Time tracking APIs**

| Method | Endpoint                | Purpose           |
| ------ | ----------------------- | ----------------- |
| POST   | `/time-tracking/start`  | Start timer       |
| POST   | `/time-tracking/stop`   | Stop active timer |
| GET    | `/time-tracking/active` | Get active timer  |

### **Time log APIs**

| Method | Endpoint         | Purpose              |
| ------ | ---------------- | -------------------- |
| GET    | `/time-logs`     | List time logs       |
| GET    | `/time-logs/:id` | Get one time log     |
| PATCH  | `/time-logs/:id` | Edit completed log   |
| DELETE | `/time-logs/:id` | Delete completed log |

### **Dashboard and analytics**

| Method | Endpoint                  | Purpose                 |
| ------ | ------------------------- | ----------------------- |
| GET    | `/dashboard/daily`        | Daily summary           |
| GET    | `/analytics/weekly`       | Weekly summary          |
| GET    | `/analytics/productivity` | Productivity statistics |

### **Additional APIs**

| Method | Endpoint                  | Purpose                   |
| ------ | ------------------------- | ------------------------- |
| POST   | `/ai/tasks/suggest`       | Generate task suggestions |
| POST   | `/reminders`              | Create reminder           |
| GET    | `/reminders`              | List reminders            |
| PATCH  | `/reminders/:id`          | Update reminder           |
| DELETE | `/reminders/:id`          | Delete reminder           |
| GET    | `/notifications`          | List notifications        |
| PATCH  | `/notifications/:id/read` | Mark notification read    |

All APIs will use consistent response structures and appropriate HTTP status codes.

For example:

- `200` — Successful request.
- `201` — Resource created.
- `204` — Successful deletion with no response body.
- `400` — Invalid request.
- `401` — Unauthenticated.
- `403` — Forbidden.
- `404` — Resource not found.
- `409` — Conflict, such as attempting to start a second timer.
- `500` — Unexpected server error.

# **8. Authentication and authorization**

We have already chosen Supabase Auth. Here's how we'll implement it.

### **Authentication flow**

**1. User logs in**

React frontend → Supabase Auth

**2. Supabase issues access token**

JWT

**3. Frontend calls Express API**

Authorization: Bearer token

**4. Express verifies JWT**

Verify signature, issuer, expiry and claims

**5. Authorization and database query**

Use authenticated user ID to scope records

### **Important distinction**

Authentication answers:

"Who are you?"

Authorization answers:

"What are you allowed to access?"

Even if a user manually changes a task ID in the API request, the backend must not return another user's task.

We will use `req.user.id` from the verified token rather than trusting user IDs submitted by the frontend.

# **9. Security and validation**

Security must be implemented throughout development, not added at the end.

### **Security measures**

| Area             | Implementation                         |
| ---------------- | -------------------------------------- |
| Authentication   | Supabase Auth                          |
| JWT verification | Supabase JWKS / supported verification |
| Authorization    | User-scoped database queries           |
| Validation       | Zod                                    |
| SQL injection    | Prisma parameterized queries           |
| Password storage | Managed by Supabase Auth               |
| Secrets          | Environment variables                  |
| CORS             | Allow only frontend origin(s)          |
| Rate limiting    | Express rate limiter                   |
| HTTP security    | Helmet                                 |
| Error handling   | Centralized error middleware           |
| Sensitive logs   | Never log access tokens or secrets     |

We will also:

- Validate all request parameters, query strings and request bodies.
- Prevent users from modifying protected fields such as `userId`.
- Enforce database constraints for relationships and timer sessions.
- Avoid exposing internal database errors to clients.
- Keep Supabase service-role credentials exclusively on the server if needed.

One important detail: Prisma access through Express is our primary data-access path. We should not treat Supabase Row Level Security as automatically protecting Prisma connections. If using a privileged database connection, our backend authorization and ownership constraints must be enforced independently.

# **10. Development phases and implementation order**

This is the most important part for our Antigravity workflow.

We will not ask Antigravity to build the entire application in one prompt. We'll divide the project into small, independently reviewable phases.

## **Development roadmap**

1. **Phase 0 — Requirement and architecture finalization** *(Completed)*
   - Finalize functional requirements.
   - Confirm business rules.
   - Finalize database relationships (`docs/DATABASE_SCHEMA.md`).
   - Finalize frontend/backend architecture (`docs/ARCHITECTURE.md`).
   - Finalize API contracts (`docs/API_DOCUMENTATION.md`).
   - Document technical decisions and phase gates (`docs/DEVELOPMENT_ROADMAP.md`).
2. **Phase 1 — Project initialization**
   - Create GitHub repository.
   - Initialize frontend and backend.
   - Configure TypeScript.
   - Configure Tailwind CSS.
   - Configure Express.
   - Configure environment variables.
   - Establish development scripts.
3. **Phase 2 — Database and Prisma setup**
   - Connect Supabase PostgreSQL.
   - Configure Prisma.
   - Implement database models.
   - Create migrations.
   - Establish relationships and constraints.
   - Test database connectivity.
4. **Phase 3 — Authentication and authorization**
   - Configure Supabase Auth.
   - Implement signup and login.
   - Implement logout and session persistence.
   - Implement Express JWT verification.
   - Implement protected frontend routes.
   - Test user data isolation.
5. **Phase 4 — Frontend foundation**
   - Setup application layout.
   - Setup routing.
   - Build reusable UI components.
   - Implement API client.
   - Configure TanStack Query.
   - Build responsive sidebar and navigation.
6. **Phase 5 — Task management**
   - Task creation.
   - Task listing.
   - Task details.
   - Task editing.
   - Task deletion.
   - Status management.
   - Search, filters and pagination.
7. **Phase 6 — Time tracking**

   Critical module
   - Start timer API.
   - Stop timer API.
   - Active timer retrieval.
   - Live frontend counter.
   - Timer persistence.
   - Prevent multiple active sessions.
   - Calculate task-level time totals.
8. **Phase 7 — Time logs**
   - Time log history.
   - Time log details.
   - Edit completed sessions.
   - Delete completed sessions.
   - Date filtering.
   - Task-wise time calculations.
9. **Phase 8 — Dashboard and daily summary**
   - Tasks worked on today.
   - Today's tracked time.
   - Completed task statistics.
   - Pending and in-progress task counts.
   - Recent activity.
10. **Phase 9 — AI integration**
    - Select AI provider.
    - Secure backend AI integration.
    - Generate task titles.
    - Generate task descriptions.
    - Allow users to review suggestions before saving.
11. **Phase 10 — Analytics and weekly summaries**
    - Weekly productivity statistics.
    - Daily comparison.
    - Task-wise time distribution.
    - Productivity charts.
12. **Phase 11 — Reminders and notifications**
    - Create reminders.
    - Reminder scheduling.
    - Due-date notifications.
    - In-app notification list.
    - Mark notifications as read.
13. **Phase 12 — Testing and quality assurance**
    - Backend unit tests.
    - API integration tests.
    - Frontend component tests.
    - End-to-end tests.
    - Security testing.
    - Timer edge-case testing.
    - Cross-device UI testing.
14. **Phase 13 — Deployment**
    - Deploy frontend.
    - Deploy backend.
    - Configure production database.
    - Configure environment variables.
    - Apply database migrations.
    - Configure Supabase Auth URLs.
    - Test production APIs.
15. **Phase 14 — Final documentation and delivery**
    - Complete README.
    - Add screenshots.
    - Add architecture diagram.
    - Document API endpoints.
    - Add setup instructions.
    - Add live demo link.
    - Verify GitHub repository and commit history.

### **How we'll work with Antigravity**

Each phase will have four steps:

1

**Planning**

Give Antigravity the specific requirements and ask it to inspect the existing project before making changes.

2

**Implementation**

Let it implement only the approved phase.

3

**Review and testing**

Inspect generated code, run tests, review database changes and fix issues.

4

**Approval and commit**

Once everything works, commit the completed phase before moving forward.

**My recommendation:** Maintain a `PROJECT_ROADMAP.md` and `ARCHITECTURE.md` in the repository. Antigravity should refer to these documents throughout development so it doesn't make inconsistent architectural decisions.

# **11. Testing strategy**

Testing should happen throughout development, not just before deployment.

We'll use the following testing tools:

| Tool                  | Purpose                         |
| --------------------- | ------------------------------- |
| Vitest                | Unit testing                    |
| Supertest             | Express API integration testing |
| React Testing Library | React component testing         |
| Playwright            | End-to-end browser testing      |

### **Critical test cases**

**Authentication**

- Unauthenticated users cannot access protected APIs.
- Expired tokens are rejected.
- User A cannot access User B's tasks.

**Task management**

- Create and update tasks.
- Reject invalid task statuses.
- Prevent unauthorized modifications.
- Verify task deletion behavior.

**Time tracking**

- Start and stop timers.
- Prevent two active timers for one user.
- Refresh the browser while a timer is running.
- Stop a timer after a long session.
- Prevent overlapping sessions.
- Verify correct duration calculations.

**Daily summaries**

- Correctly calculate tracked time.
- Exclude sessions outside the selected day.
- Respect user timezone.
- Avoid counting deleted tasks incorrectly.

**End-to-end testing**

We'll test complete user journeys:

1. Register.
2. Log in.
3. Create a task.
4. Start tracking.
5. Refresh the browser.
6. Stop tracking.
7. View time logs.
8. Check daily summary.
9. Log out.

This is more valuable than testing individual buttons alone.

# **12. Deployment strategy**

I recommend a simple deployment architecture.

[How to Use Vercel - Getting Started Guide (2026) | Delv](https://images.openai.com/static-rsc-4/II9DBEprjDf0_Y2RIUGxgZ4bjOULzr-2p-vKNBRgqy7HlRqGOMqEpPcOwUNksEJ5cF_VNDkA9VOZEQMGM7tEd68wU6Qq1Ie8oBMWk56TuhpHeXCmYhRbaAIW1gPry2H2caHr25d3R9XsGDeBbGjL3gVZdw_ZqTY_kipySshbK7A?purpose=inline)

**Frontend — Vercel**

React + Vite production build

[Render (@render) on X](https://images.openai.com/static-rsc-4/wKuBY_zcf64ttGPyESpBDG-V490Hn_TYZxef8XfyIUzvVCvdQyPD3EOTN6TNBbfYxIQ4IqkuHN6S_Ny9KtN4LIRg8rb3ree1I49ipCrdmd6lynxIH_G3140PVipKe6t0NvzUKa1w-j4U-mWqY4kQHDgFUpmkdb54QobER7rsyw8?purpose=inline)

**Backend — Render**

Node.js + Express API server

[Vercel: Qué es, cómo funciona y para qué sirve en Vibe Coding](https://images.openai.com/static-rsc-4/aK3jlgb5koW8jvp9csdHApJIyRVc7aIX0rGbUfl1r9wb0KL55TAHB71QfhKpLr9GNeYQdC_B-MBye4IOKTJhH_gCEoYBCeA29ZRUVe_V3yW0wmgIhOtq2Pcjnytlmxl7ngmFU8NKi2N7g4kqGGHoVlZkXMiwo3gqsWgztUr7TYw?purpose=inline)

**Database and Auth — Supabase**

PostgreSQL database + Supabase Auth

[Microsoft to acquire GitHub - AfterDawn](https://images.openai.com/static-rsc-4/-lb_iogiq5zXHpBnKDc8Lb24rsScaXiGkVPIhVqUjQLdgxvGSpw0LfxuG6m40ULo4Sw34iEPG3NhT0rLde4Nu301igEbmVt05UxDGMXCRON1uH7CZlh5oyG5qUhVJte8wnHKTNXHRw5gC9Apys_o0H9sBkJA7teAuSAAtkxZktY?purpose=inline)

**Source control — GitHub**

Source code and version history

### **Production deployment considerations**

- Frontend and backend will have separate environment configurations.
- Backend CORS will allow only approved frontend origins.
- Production secrets will be configured through hosting environment settings.
- Prisma migrations will be applied through a controlled deployment step.
- Supabase Auth redirect URLs will be configured for production.
- We will add a backend health-check endpoint.
- We will test the deployed application, not just the local version.

For reminders, we'll use a scheduled backend job or managed scheduler. We won't introduce a separate microservice just for notifications.

One important consideration: the backend hosting plan must support reliable scheduled execution if we want reminders to be delivered on time.

# **13. Git workflow and documentation**

### **Git workflow**

For this assignment, a simple feature-branch workflow is sufficient.

Example:

```
main
 │
 ├── feature/project-setup
 ├── feature/database-schema
 ├── feature/authentication
 ├── feature/task-management
 ├── feature/time-tracking
 ├── feature/dashboard
 ├── feature/analytics
 └── feature/reminders
```

Use conventional commit messages:

```
chore: initialize frontend and backend
feat: implement supabase authentication
feat: add task CRUD APIs
feat: implement time tracking
feat: add daily productivity summary
fix: prevent duplicate active timers
test: add task authorization tests
docs: update project setup instructions
```

We don't need complicated GitFlow for a project of this size.

### **Documentation structure**

Our repository should eventually contain:

```
project/
│
├── frontend/
├── backend/
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_DOCUMENTATION.md
│   └── DEVELOPMENT_ROADMAP.md
│
├── README.md
├── .gitignore
└── LICENSE
```

The README will include:

- Project overview.
- Features.
- Tech stack.
- Architecture overview.
- Database overview.
- Local setup instructions.
- Environment variable examples.
- API documentation.
- Live demo link.
- Screenshots.
- Optional reviewer credentials.

Never commit actual `.env` files, database credentials, AI API keys or Supabase secrets.

# **14. Architectural decisions we need to finalize**

Before implementation, there are a few decisions that affect our database schema and business logic.

These are my recommended defaults:

| Decision              | My recommendation               | Reason                                     |
| --------------------- | ------------------------------- | ------------------------------------------ |
| Architecture          | Modular monolith                | Simple to maintain and deploy              |
| API style             | REST API                        | Fits the application requirements          |
| Authentication        | Supabase Auth                   | Avoid building password infrastructure     |
| Database access       | Prisma through Express          | Centralized business logic                 |
| Active timers         | One per user                    | Prevent overlapping sessions               |
| Timer storage         | Database timestamps             | Survives refreshes and restarts            |
| Task deletion         | Soft delete                     | Preserves historical time logs             |
| Timezone              | User-configurable               | Accurate daily summaries                   |
| API validation        | Zod                             | Consistent request validation              |
| Frontend server state | TanStack Query                  | Caching and synchronization                |
| Testing               | Vitest + Supertest + Playwright | Covers backend, frontend and user journeys |
| Deployment            | Vercel + Render + Supabase      | Straightforward hosting                    |

## **15. Decisions approved for implementation**

The five key architectural decisions are finalized with the recommended defaults:

1. **Task deletion:** **Soft delete** (`deletedAt` timestamp preserves historical `TimeLog` records).
2. **Timer restrictions:** **One active timer per user** (enforced transactionally and via PostgreSQL partial unique index).
3. **Completed tasks:** **Cannot track time on completed tasks unless reopened** (and tasks with an active timer must be stopped before marking `COMPLETED`).
4. **Reminders:** **In-app notifications only** (promoted via periodic sweeper + request-time fallback).
5. **AI integration:** **Gemini API** (server-side only via `POST /api/v1/ai/tasks/suggest`, previewed before saving).

## **16. How we'll proceed from here**

**Phase 0 — Architecture finalization** *(Completed)*

1. Approved business rules and all five architectural decisions.
2. Finalized database schema, fields, constraints, and relationships in [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md).
3. Finalized backend and frontend architecture in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).
4. Finalized REST API contracts in [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md).
5. Created phase gates and development roadmap in [`docs/DEVELOPMENT_ROADMAP.md`](./docs/DEVELOPMENT_ROADMAP.md).

**Phase 1 — Project initialization** *(Next up)*

We are ready to initialize `frontend/`, `backend/`, TypeScript, Tailwind CSS, Express, environment templates, and health check endpoints.