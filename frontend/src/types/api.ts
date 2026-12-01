export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type ReminderStatus = 'PENDING' | 'TRIGGERED' | 'DISMISSED';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface HealthStatus {
  status: string;
  database: string;
  timestamp: string;
}

export interface UserSettings {
  timezone: string;
  dailyGoalMinutes: number;
  weekStartsOn: number;
  inAppReminders: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  settings: UserSettings;
  createdAt: string;
}

export interface UpdateProfilePayload {
  name?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateSettingsPayload {
  timezone?: string;
  dailyGoalMinutes?: number;
  weekStartsOn?: 0 | 1;
  inAppReminders?: boolean;
}

export interface TaskDto {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  rawInput: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  totalTrackedSeconds: number;
  isTracking: boolean;
}

export interface TaskRecentLogDto {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  notes: string | null;
}

export interface TaskDetailDto extends TaskDto {
  recentTimeLogs: TaskRecentLogDto[];
}

export interface CreateTaskPayload {
  title: string;
  description?: string | null;
  rawInput?: string | null;
  priority?: TaskPriority;
  status?: 'PENDING' | 'IN_PROGRESS';
  dueDate?: string | null;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: string | null;
}

export interface ListTasksParams {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'dueDate' | 'priority';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ActiveTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: string;
  elapsedSeconds: number;
  notes: string | null;
}

export interface StartedTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: string;
  endedAt: null;
  notes: string | null;
}

export interface StoppedTimerDto {
  id: string;
  taskId: string;
  taskTitle: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  notes: string | null;
  taskTotalTrackedSeconds: number;
}

export interface StartTimerPayload {
  taskId: string;
  notes?: string | null;
}

export interface StopTimerPayload {
  notes?: string | null;
}

export interface TimeLogDto {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  isTaskDeleted: boolean;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListTimeLogsParams {
  taskId?: string;
  from?: string;
  to?: string;
  includeActive?: boolean;
  page?: number;
  limit?: number;
}

export interface UpdateTimeLogPayload {
  startedAt?: string;
  endedAt?: string;
  notes?: string | null;
}

export interface DailyTaskSummaryItem {
  taskId: string;
  title: string;
  status: TaskStatus;
  isTaskDeleted: boolean;
  trackedSecondsToday: number;
  sessionsCount: number;
}

export interface DailyCompletedTaskItem {
  taskId: string;
  title: string;
  completedAt: string;
}

export interface DailyRecentActivityItem {
  timeLogId: string;
  taskId: string;
  taskTitle: string;
  isTaskDeleted: boolean;
  startedAt: string;
  endedAt: string | null;
  clippedSecondsToday: number;
  notes: string | null;
}

export interface DailyDashboardDto {
  date: string;
  timezone: string;
  totalTrackedSeconds: number;
  dailyGoalMinutes: number;
  taskCounts: {
    pending: number;
    inProgress: number;
    completedToday: number;
    totalCompleted: number;
  };
  tasksWorkedOn: DailyTaskSummaryItem[];
  completedTasksToday: DailyCompletedTaskItem[];
  recentActivity: DailyRecentActivityItem[];
}

export interface AiTaskSuggestPayload {
  input: string;
}

export interface AiTaskSuggestDto {
  rawInput: string;
  suggestedTitle: string;
  suggestedDescription: string;
}

export interface WeeklyDailyBreakdownItem {
  date: string;
  dayLabel: string;
  trackedSeconds: number;
  sessionsCount: number;
  completedTasksCount: number;
}

export interface WeeklyAnalyticsDto {
  weekStart: string;
  weekEnd: string;
  timezone: string;
  totalTrackedSeconds: number;
  averageDailySeconds: number;
  completedTasksCount: number;
  dailyBreakdown: WeeklyDailyBreakdownItem[];
}

export interface ProductivityTaskItem {
  taskId: string;
  title: string;
  isTaskDeleted: boolean;
  trackedSeconds: number;
  percentage: number;
}

export interface ProductivityAnalyticsDto {
  range: '7d' | '30d';
  timezone: string;
  totalTrackedSeconds: number;
  byTask: ProductivityTaskItem[];
  byPriority: {
    LOW: number;
    MEDIUM: number;
    HIGH: number;
  };
}

export interface ReminderDto {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  remindAt: string;
  message: string | null;
  status: ReminderStatus;
  triggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReminderPayload {
  taskId: string;
  remindAt: string;
  message?: string | null;
}

export interface UpdateReminderPayload {
  remindAt?: string;
  message?: string | null;
  status?: 'PENDING' | 'DISMISSED';
}

export interface NotificationDto {
  id: string;
  userId: string;
  reminderId: string | null;
  type: 'REMINDER_DUE' | 'SYSTEM';
  title: string;
  body: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsListDto {
  notifications: NotificationDto[];
  unreadCount: number;
  meta?: PaginationMeta;
}
