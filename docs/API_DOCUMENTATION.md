# REST API Specification — Task-Flow

**Status:** Finalized (Phase 0)  
**Base URL:** `/api/v1`  
**Authentication:** `Authorization: Bearer <supabase_access_token>` (required on all endpoints except `GET /api/v1/health`)

---

## 1. Conventions & Standard Envelopes

### 1.1 Response Formats

**Success Response:**
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```
(`meta` is included for paginated collections, e.g. `{ "page": 1, "limit": 20, "total": 45, "totalPages": 3 }`.)

**Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": [
      { "path": "title", "message": "Title is required" }
    ]
  }
}
```

### 1.2 Standard HTTP Status & Error Codes

| Status | `error.code` Examples | When Used |
|---|---|---|
| `200` | — | Successful `GET`, `PATCH`, or `POST /stop` |
| `201` | — | Resource created (`POST /tasks`, `POST /time-tracking/start`, `POST /reminders`) |
| `204` | — | Successful `DELETE` with empty body |
| `400` | `VALIDATION_ERROR`, `INVALID_TIMEZONE`, `INVALID_DATE_RANGE` | Zod validation failure or malformed parameters |
| `401` | `UNAUTHORIZED`, `TOKEN_EXPIRED` | Missing, invalid, or expired Supabase JWT |
| `404` | `NOT_FOUND`, `NO_ACTIVE_TIMER` | Missing resource or resource owned by another user |
| `409` | `ACTIVE_TIMER_EXISTS`, `TASK_COMPLETED`, `ACTIVE_TIMER_RUNNING`, `ACTIVE_TIMER_IMMUTABLE`, `TIME_LOG_OVERLAP` | Business-rule state conflict |
| `429` | `RATE_LIMIT_EXCEEDED` | Global or AI rate limit exceeded |
| `503` | `AI_UNAVAILABLE` | Gemini API unavailable or unconfigured |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server failure |

---

## 2. Health Endpoint

### `GET /api/v1/health` *(Public)*
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "status": "ok",
      "database": "connected",
      "timestamp": "2026-12-01T09:30:00.000Z"
    }
  }
  ```

---

## 3. Users & Settings

### `GET /api/v1/users/me`
Returns the authenticated user's profile and settings (lazily provisioned on first call).
- **Response `200`:** `{ id, email, name, avatarUrl, settings: { timezone, dailyGoalMinutes, weekStartsOn, inAppReminders }, createdAt }`

### `PATCH /api/v1/users/me`
- **Body:** `{ name?: string (1..100), avatarUrl?: string | null }`
- **Response `200`:** Updated user profile.

### `GET /api/v1/settings`
- **Response `200`:** `{ timezone, dailyGoalMinutes, weekStartsOn, inAppReminders }`

### `PATCH /api/v1/settings`
- **Body:** `{ timezone?: string (valid IANA), dailyGoalMinutes?: int (15..1440), weekStartsOn?: 0 | 1, inAppReminders?: boolean }`
- **Validation:** `timezone` verified against `Intl.DateTimeFormat(undefined, { timeZone })`. Invalid values return `400 INVALID_TIMEZONE`.
- **Response `200`:** Updated settings object.

---

## 4. Tasks

### `POST /api/v1/tasks`
Creates a task owned by `req.user.id`.
- **Body:**
  ```json
  {
    "title": "Follow up with UI Designer",
    "description": "Send a Slack message to confirm wireframe delivery status.",
    "rawInput": "follow up with designer",
    "priority": "MEDIUM",
    "status": "PENDING",
    "dueDate": "2026-12-03T18:00:00.000Z"
  }
  ```
  - `title` required (1–200 chars); `description`, `rawInput`, `priority` (`LOW | MEDIUM | HIGH`, default `MEDIUM`), `status` (`PENDING | IN_PROGRESS`, default `PENDING`), `dueDate` (ISO datetime or `null`) optional.
- **Response `201`:** Created task with `totalTrackedSeconds: 0` and `isTracking: false`.

### `GET /api/v1/tasks`
Lists non-deleted tasks (`deletedAt IS NULL`) for `req.user.id`.
- **Query Params:**
  - `status`: `PENDING | IN_PROGRESS | COMPLETED` (optional)
  - `priority`: `LOW | MEDIUM | HIGH` (optional)
  - `search`: string matching `title` or `description` (case-insensitive, optional)
  - `sortBy`: `createdAt | updatedAt | dueDate | priority` (default `createdAt`)
  - `sortOrder`: `asc | desc` (default `desc`)
  - `page`: int >= 1 (default `1`)
  - `limit`: int 1..100 (default `20`)
- **Response `200`:** Array of tasks, each enriched with `totalTrackedSeconds` (sum of completed logs) and `isTracking` (`true` if the user's active timer belongs to this task), plus `meta`.

### `GET /api/v1/tasks/:id`
Returns one non-deleted task owned by `req.user.id`, including `totalTrackedSeconds`, `isTracking`, and recent `timeLogs` summary.
- **Response `200` / `404`**

### `PATCH /api/v1/tasks/:id`
Updates task fields and/or status.
- **Body:** `{ title?, description?, priority?, status?, dueDate? }`
- **Rules:**
  - Changing `status` to `COMPLETED` while an active timer is running on this task returns `409 ACTIVE_TIMER_RUNNING`.
  - Transitioning to `COMPLETED` sets `completedAt = now()`; reopening (`PENDING` or `IN_PROGRESS`) clears `completedAt = null`.
- **Response `200` / `404` / `409`**

### `DELETE /api/v1/tasks/:id`
Soft-deletes a task (`deletedAt = now()`).
- **Rules:**
  - Cannot delete a task that currently has an active timer (`409 ACTIVE_TIMER_RUNNING`).
  - Automatically sets any `PENDING` reminders for this task to `DISMISSED`.
  - Preserves all existing `TimeLog` rows.
- **Response `204` / `404` / `409`**

---

## 5. Time Tracking (Live Timer)

### `POST /api/v1/time-tracking/start`
Starts a tracking session on a task.
- **Body:** `{ "taskId": "<uuid>", "notes": "<optional string>" }`
- **Rules:**
  - Task must exist, belong to `req.user.id`, and have `deletedAt === null` (`404` otherwise).
  - Task `status` must not be `COMPLETED` (`409 TASK_COMPLETED`).
  - User must not already have an active timer (`409 ACTIVE_TIMER_EXISTS`, including `activeTimeLog` details in `error.details`).
  - If task `status === 'PENDING'`, transitions task `status` to `IN_PROGRESS`.
- **Response `201`:** `{ id, taskId, taskTitle, startedAt, endedAt: null, notes }`

### `POST /api/v1/time-tracking/stop`
Stops the user's currently active timer.
- **Body (optional):** `{ "notes": "<optional updated session note>" }`
- **Rules:**
  - Finds user's `TimeLog` where `endedAt IS NULL` (`404 NO_ACTIVE_TIMER` if none).
  - Records `endedAt = now()` (UTC) and server-computes `durationSeconds`.
- **Response `200`:** Completed `TimeLog` object + `taskTotalTrackedSeconds`.

### `GET /api/v1/time-tracking/active`
Returns the user's currently running timer, or `null` if idle.
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "id": "uuid",
      "taskId": "uuid",
      "taskTitle": "Follow up with UI Designer",
      "startedAt": "2026-12-01T09:15:00.000Z",
      "elapsedSeconds": 900,
      "notes": null
    }
  }
  ```
  (Or `"data": null` when no timer is active.)

---

## 6. Time Logs

### `GET /api/v1/time-logs`
Lists time logs for `req.user.id` (newest first).
- **Query Params:**
  - `taskId`: UUID (optional)
  - `from`: ISO datetime or `YYYY-MM-DD` (interpreted in user timezone if date-only, optional)
  - `to`: ISO datetime or `YYYY-MM-DD` (optional)
  - `includeActive`: boolean (default `false`)
  - `page` (default `1`), `limit` (default `20`, max `100`)
- **Response `200`:** Array of logs with `{ id, taskId, taskTitle, isTaskDeleted, startedAt, endedAt, durationSeconds, notes }`, plus `meta`.

### `GET /api/v1/time-logs/:id`
Returns a single time log owned by `req.user.id`.
- **Response `200` / `404`**

### `PATCH /api/v1/time-logs/:id`
Edits a **completed** time log.
- **Body:** `{ startedAt?: ISO datetime, endedAt?: ISO datetime, notes?: string | null }`
- **Rules:**
  - Rejects active logs (`endedAt === null`) with `409 ACTIVE_TIMER_IMMUTABLE`.
  - Resulting `endedAt` must be strictly greater than `startedAt` and `<= now()` (`400 INVALID_DATE_RANGE`).
  - Resulting `[startedAt, endedAt)` must not overlap any other `TimeLog` for `req.user.id` (`409 TIME_LOG_OVERLAP`).
  - Server recomputes `durationSeconds`.
- **Response `200` / `400` / `404` / `409`**

### `DELETE /api/v1/time-logs/:id`
Deletes a **completed** time log.
- **Rules:** Rejects active logs with `409 ACTIVE_TIMER_IMMUTABLE`.
- **Response `204` / `404` / `409`**

---

## 7. Dashboard & Analytics

### `GET /api/v1/dashboard/daily`
Returns the daily productivity summary in the user's configured timezone.
- **Query Params:** `date` (`YYYY-MM-DD`, optional; defaults to today in `UserSettings.timezone`).
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "date": "2026-12-01",
      "timezone": "Asia/Kolkata",
      "totalTrackedSeconds": 7540,
      "dailyGoalMinutes": 240,
      "taskCounts": {
        "pending": 3,
        "inProgress": 2,
        "completedToday": 1,
        "totalCompleted": 8
      },
      "tasksWorkedOn": [
        {
          "taskId": "uuid",
          "title": "Follow up with UI Designer",
          "status": "IN_PROGRESS",
          "isTaskDeleted": false,
          "trackedSecondsToday": 3600,
          "sessionsCount": 2
        }
      ],
      "completedTasksToday": [
        { "taskId": "uuid", "title": "Setup database schema", "completedAt": "..." }
      ],
      "recentActivity": []
    }
  }
  ```

### `GET /api/v1/analytics/weekly`
Returns a 7-day breakdown starting from the configured `weekStartsOn` (or specified `startDate`).
- **Query Params:** `startDate` (`YYYY-MM-DD`, optional; defaults to start of current week in user timezone).
- **Response `200`:**
  - `weekStart`, `weekEnd`, `timezone`, `totalTrackedSeconds`, `averageDailySeconds`, `completedTasksCount`
  - `dailyBreakdown`: 7 entries (`{ date, dayLabel, trackedSeconds, sessionsCount, completedTasksCount }`)

### `GET /api/v1/analytics/productivity`
Returns task-wise time distribution and status/priority summary over a selectable range (`7d | 30d`, default `7d`).
- **Query Params:** `range` (`7d | 30d`)
- **Response `200`:** `{ range, totalTrackedSeconds, byTask: [{ taskId, title, isTaskDeleted, trackedSeconds, percentage }], byPriority: { LOW, MEDIUM, HIGH } }`

---

## 8. AI Assistance

### `POST /api/v1/ai/tasks/suggest`
Generates a structured task title and description from natural-language input via Gemini API. Does **not** persist any database record.
- **Rate Limit:** 15 requests / minute / user.
- **Body:** `{ "input": "follow up with designer" }` (3–500 chars)
- **Response `200`:**
  ```json
  {
    "success": true,
    "data": {
      "rawInput": "follow up with designer",
      "suggestedTitle": "Follow up with UI Designer",
      "suggestedDescription": "Send a Slack message to confirm wireframe delivery status."
    }
  }
  ```
- **Errors:** `400 VALIDATION_ERROR`, `429 RATE_LIMIT_EXCEEDED`, `503 AI_UNAVAILABLE`

---

## 9. Reminders & Notifications

### `POST /api/v1/reminders`
Creates a reminder linked to a non-deleted task owned by `req.user.id`.
- **Body:** `{ taskId: UUID, remindAt: ISO datetime (must be in future), message?: string (max 300) }`
- **Response `201`:** Created reminder (`status: "PENDING"`).

### `GET /api/v1/reminders`
Promotes any due `PENDING` reminders for `req.user.id`, then lists reminders.
- **Query Params:** `status` (`PENDING | TRIGGERED | DISMISSED`, optional), `taskId` (UUID, optional), `page` (default `1`), `limit` (default `20`, max `100`).
- **Response `200`:** Array of reminders with `taskTitle`, plus `meta`.

### `PATCH /api/v1/reminders/:id`
Updates `remindAt`, `message`, or `status` (`DISMISSED`, or `PENDING` if rescheduling).
- **Response `200` / `404`**

### `DELETE /api/v1/reminders/:id`
Deletes a reminder owned by `req.user.id`.
- **Response `204` / `404`**

### `GET /api/v1/notifications`
Promotes any due `PENDING` reminders for `req.user.id`, then returns notifications newest-first plus unread count.
- **Query Params:** `unreadOnly` (`true | false`, default `false`), `page` (default `1`), `limit` (default `20`).
- **Response `200`:** `{ notifications: [...], unreadCount: 2 }` (`meta` included).

### `PATCH /api/v1/notifications/:id/read`
Marks one notification read (`isRead = true`, `readAt = now()`).
- **Response `200` / `404`**

### `PATCH /api/v1/notifications/read-all`
Marks all unread notifications for `req.user.id` as read.
- **Response `200`:** `{ updatedCount }`
