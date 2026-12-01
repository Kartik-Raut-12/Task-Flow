# Database Schema Specification — Task-Flow

**Status:** Finalized (Phase 0)  
**Database Engine:** PostgreSQL (Supabase)  
**ORM:** Prisma

---

## 1. Entity-Relationship Overview

```text
User (1) ────── (1) UserSettings
  │
  ├── (1:N) ── Task (soft-deleted via deletedAt)
  │              │
  │              ├── (1:N) ── TimeLog (also stores userId for direct scoping)
  │              └── (1:N) ── Reminder
  │
  ├── (1:N) ── TimeLog
  ├── (1:N) ── Reminder ── (0..1) ── Notification
  └── (1:N) ── Notification
```

### Core Design Rules

1. **Supabase Auth Alignment:** `User.id` is a UUID (`@db.Uuid`) matching `auth.users.id` from Supabase Auth (`sub` claim in JWT). No password hashes are stored in application tables.
2. **All Timestamps in UTC:** Every `DateTime` column maps to PostgreSQL `TIMESTAMPTZ` (`@db.Timestamptz(3)`). Local date calculations happen in application services using `UserSettings.timezone`.
3. **Dual Foreign Keys on `TimeLog` and `Reminder`:** Storing both `userId` and `taskId` makes ownership queries fast and explicit without extra joins, and service transactions verify `task.userId === userId` before creation.
4. **Soft Deletion on `Task`:** Deleting a task sets `deletedAt = now()` rather than deleting the row, preserving `TimeLog` integrity and historical analytics.

---

## 2. Finalized Prisma Schema (`backend/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum TaskStatus {
  PENDING
  IN_PROGRESS
  COMPLETED
}

enum TaskPriority {
  LOW
  MEDIUM
  HIGH
}

enum ReminderStatus {
  PENDING
  TRIGGERED
  DISMISSED
}

enum NotificationType {
  REMINDER_DUE
  SYSTEM
}

model User {
  id            String         @id @db.Uuid
  email         String         @unique
  name          String?
  avatarUrl     String?        @map("avatar_url")
  createdAt     DateTime       @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt     DateTime       @updatedAt @map("updated_at") @db.Timestamptz(3)

  settings      UserSettings?
  tasks         Task[]
  timeLogs      TimeLog[]
  reminders     Reminder[]
  notifications Notification[]

  @@map("users")
}

model UserSettings {
  id                  String   @id @default(uuid()) @db.Uuid
  userId              String   @unique @map("user_id") @db.Uuid
  timezone            String   @default("UTC")
  dailyGoalMinutes    Int      @default(240) @map("daily_goal_minutes")
  weekStartsOn        Int      @default(1) @map("week_starts_on") // 0 = Sunday, 1 = Monday
  inAppReminders      Boolean  @default(true) @map("in_app_reminders")
  createdAt           DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt           DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  user                User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@map("user_settings")
}

model Task {
  id          String       @id @default(uuid()) @db.Uuid
  userId      String       @map("user_id") @db.Uuid
  title       String       @db.VarChar(200)
  description String?      @db.Text
  rawInput    String?      @map("raw_input") @db.VarChar(500)
  status      TaskStatus   @default(PENDING)
  priority    TaskPriority @default(MEDIUM)
  dueDate     DateTime?    @map("due_date") @db.Timestamptz(3)
  completedAt DateTime?    @map("completed_at") @db.Timestamptz(3)
  deletedAt   DateTime?    @map("deleted_at") @db.Timestamptz(3)
  createdAt   DateTime     @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt   DateTime     @updatedAt @map("updated_at") @db.Timestamptz(3)

  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  timeLogs    TimeLog[]
  reminders   Reminder[]

  @@index([userId, deletedAt, status])
  @@index([userId, deletedAt, createdAt(sort: Desc)])
  @@index([userId, dueDate])
  @@map("tasks")
}

model TimeLog {
  id              String    @id @default(uuid()) @db.Uuid
  userId          String    @map("user_id") @db.Uuid
  taskId          String    @map("task_id") @db.Uuid
  startedAt       DateTime  @map("started_at") @db.Timestamptz(3)
  endedAt         DateTime? @map("ended_at") @db.Timestamptz(3)
  durationSeconds Int?      @map("duration_seconds")
  notes           String?   @db.VarChar(500)
  createdAt       DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt       DateTime  @updatedAt @map("updated_at") @db.Timestamptz(3)

  user            User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  task            Task      @relation(fields: [taskId], references: [id], onDelete: Restrict)

  @@index([userId, startedAt(sort: Desc)])
  @@index([userId, taskId, startedAt(sort: Desc)])
  @@index([userId, endedAt])
  @@map("time_logs")
}

model Reminder {
  id           String         @id @default(uuid()) @db.Uuid
  userId       String         @map("user_id") @db.Uuid
  taskId       String         @map("task_id") @db.Uuid
  remindAt     DateTime       @map("remind_at") @db.Timestamptz(3)
  message      String?        @db.VarChar(300)
  status       ReminderStatus @default(PENDING)
  triggeredAt  DateTime?      @map("triggered_at") @db.Timestamptz(3)
  createdAt    DateTime       @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt    DateTime       @updatedAt @map("updated_at") @db.Timestamptz(3)

  user         User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  task         Task           @relation(fields: [taskId], references: [id], onDelete: Cascade)
  notification Notification?

  @@index([status, remindAt])
  @@index([userId, status, remindAt])
  @@map("reminders")
}

model Notification {
  id         String           @id @default(uuid()) @db.Uuid
  userId     String           @map("user_id") @db.Uuid
  reminderId String?          @unique @map("reminder_id") @db.Uuid
  type       NotificationType @default(REMINDER_DUE)
  title      String           @db.VarChar(200)
  body       String?          @db.VarChar(500)
  isRead     Boolean          @default(false) @map("is_read")
  readAt     DateTime?        @map("read_at") @db.Timestamptz(3)
  createdAt  DateTime         @default(now()) @map("created_at") @db.Timestamptz(3)

  user       User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  reminder   Reminder?        @relation(fields: [reminderId], references: [id], onDelete: SetNull)

  @@index([userId, isRead, createdAt(sort: Desc)])
  @@map("notifications")
}
```

---

## 3. Custom PostgreSQL Migration Constraints

Prisma does not natively express partial unique indexes or `CHECK` constraints in `schema.prisma`, so Phase 2 migrations **must** append the following SQL statements to the initial migration:

```sql
-- 1. Enforce at most ONE active timer (ended_at IS NULL) per user
CREATE UNIQUE INDEX "time_logs_one_active_per_user_idx"
  ON "time_logs" ("user_id")
  WHERE "ended_at" IS NULL;

-- 2. Enforce valid time interval and state consistency on time_logs
ALTER TABLE "time_logs"
  ADD CONSTRAINT "time_logs_valid_interval_chk"
  CHECK (
    ("ended_at" IS NULL AND "duration_seconds" IS NULL)
    OR
    ("ended_at" IS NOT NULL AND "ended_at" > "started_at" AND "duration_seconds" >= 0)
  );

-- 3. Enforce valid user_settings bounds
ALTER TABLE "user_settings"
  ADD CONSTRAINT "user_settings_bounds_chk"
  CHECK (
    "daily_goal_minutes" BETWEEN 15 AND 1440
    AND "week_starts_on" IN (0, 1)
  );
```

> **Note on `time_logs_valid_interval_chk`:** If a user clicks Stop within the same millisecond as Start (`endedAt === startedAt`), the backend clamps `endedAt` to `Math.max(now, startedAt + 1ms)` or `durationSeconds` to `>= 0` with `endedAt > startedAt` so the check constraint always holds.

---

## 4. Field & Relation Notes

| Model | Field / Relation | Rationale |
|---|---|---|
| `Task` | `rawInput` | Preserves the user's original natural-language prompt when AI title/description refinement was used. |
| `Task` | `completedAt` | Set when status transitions to `COMPLETED`; cleared (`null`) if reopened to `PENDING` or `IN_PROGRESS`. |
| `Task` | `deletedAt` | Soft delete marker. Also auto-dismisses any `PENDING` reminders on that task when soft-deleted. |
| `TimeLog` | `onDelete: Restrict` on `task` | Prevents accidental hard-deletion of tasks that have tracked time logs. |
| `TimeLog` | `notes` | Optional short session note editable on active or completed logs (text-only note; time bounds remain immutable while active). |
| `Reminder` | `status` | `PENDING` -> `TRIGGERED` (when due notification is created) or `DISMISSED` (manually cancelled/task deleted). |
| `Notification` | `reminderId @unique` | Guarantees at most one in-app notification is ever generated per reminder. |
