import type {
  ActiveTimerDto,
  AiTaskSuggestDto,
  AiTaskSuggestPayload,
  CreateReminderPayload,
  CreateTaskPayload,
  DailyDashboardDto,
  HealthStatus,
  ListTasksParams,
  ListTimeLogsParams,
  NotificationsListDto,
  PaginatedResponse,
  PaginationMeta,
  ProductivityAnalyticsDto,
  ReminderDto,
  ReminderStatus,
  StartedTimerDto,
  StartTimerPayload,
  StoppedTimerDto,
  StopTimerPayload,
  TaskDetailDto,
  TaskDto,
  TimeLogDto,
  UpdateProfilePayload,
  UpdateReminderPayload,
  UpdateSettingsPayload,
  UpdateTaskPayload,
  UpdateTimeLogPayload,
  UserProfile,
  UserSettings,
  WeeklyAnalyticsDto,
} from '../types/api';
import { supabase } from './supabase';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').trim().replace(/\/+$/, '');

export interface ApiSuccessResponse<T, M = Record<string, unknown>> {
  success: true;
  data: T;
  meta?: M;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export type { HealthStatus, UserProfile, UserSettings };

async function getAccessToken(): Promise<string | null> {
  if (!supabase) {
    return null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!supabase) {
    return null;
  }
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    return null;
  }
  return data.session?.access_token ?? null;
}

async function executeFetch(path: string, init: RequestInit | undefined, token: string | null) {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...init,
    headers,
  });
}

async function requestEnvelope<T, M = Record<string, unknown>>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T; meta?: M }> {
  const token = await getAccessToken();
  let response = await executeFetch(path, init, token);

  // Retry once after refreshing Supabase session if access token expired
  if (response.status === 401 && supabase && token) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await executeFetch(path, init, refreshedToken);
    }
  }

  if (response.status === 204) {
    return { data: undefined as T };
  }

  const payload = (await response.json()) as ApiSuccessResponse<T, M> | ApiErrorResponse;

  if (!response.ok || !payload.success) {
    if (!payload.success) {
      throw new ApiError(
        response.status,
        payload.error.code,
        payload.error.message,
        payload.error.details,
      );
    }
    throw new ApiError(response.status, 'REQUEST_FAILED', 'Request failed');
  }

  return { data: payload.data, meta: payload.meta };
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await requestEnvelope<T>(path, init);
  return result.data;
}

export function fetchHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>('/health');
}

export function fetchMyProfile(): Promise<UserProfile> {
  return apiRequest<UserProfile>('/users/me');
}

export function updateMyProfile(payload: UpdateProfilePayload): Promise<UserProfile> {
  return apiRequest<UserProfile>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function updateMySettings(payload: UpdateSettingsPayload): Promise<UserSettings> {
  return apiRequest<UserSettings>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function fetchTasks(
  params: ListTasksParams = {},
): Promise<PaginatedResponse<TaskDto>> {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.priority) query.set('priority', params.priority);
  if (params.search) query.set('search', params.search);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  const result = await requestEnvelope<TaskDto[], PaginationMeta>(
    `/tasks${qs ? `?${qs}` : ''}`,
  );

  return {
    items: result.data,
    meta: result.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 20,
      total: result.data.length,
      totalPages: 1,
    },
  };
}

export function fetchTask(taskId: string): Promise<TaskDetailDto> {
  return apiRequest<TaskDetailDto>(`/tasks/${taskId}`);
}

export function createTask(payload: CreateTaskPayload): Promise<TaskDto> {
  return apiRequest<TaskDto>('/tasks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTask(taskId: string, payload: UpdateTaskPayload): Promise<TaskDto> {
  return apiRequest<TaskDto>(`/tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTask(taskId: string): Promise<void> {
  return apiRequest<void>(`/tasks/${taskId}`, {
    method: 'DELETE',
  });
}

export function fetchActiveTimer(): Promise<ActiveTimerDto | null> {
  return apiRequest<ActiveTimerDto | null>('/time-tracking/active');
}

export function startTimer(payload: StartTimerPayload): Promise<StartedTimerDto> {
  return apiRequest<StartedTimerDto>('/time-tracking/start', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function stopTimer(payload: StopTimerPayload = {}): Promise<StoppedTimerDto> {
  return apiRequest<StoppedTimerDto>('/time-tracking/stop', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchTimeLogs(
  params: ListTimeLogsParams = {},
): Promise<PaginatedResponse<TimeLogDto>> {
  const query = new URLSearchParams();
  if (params.taskId) query.set('taskId', params.taskId);
  if (params.from) query.set('from', params.from);
  if (params.to) query.set('to', params.to);
  if (params.includeActive !== undefined) query.set('includeActive', String(params.includeActive));
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  const result = await requestEnvelope<TimeLogDto[], PaginationMeta>(
    `/time-logs${qs ? `?${qs}` : ''}`,
  );

  return {
    items: result.data,
    meta: result.meta ?? {
      page: params.page ?? 1,
      limit: params.limit ?? 20,
      total: result.data.length,
      totalPages: 1,
    },
  };
}

export function updateTimeLog(
  timeLogId: string,
  payload: UpdateTimeLogPayload,
): Promise<TimeLogDto> {
  return apiRequest<TimeLogDto>(`/time-logs/${timeLogId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteTimeLog(timeLogId: string): Promise<void> {
  return apiRequest<void>(`/time-logs/${timeLogId}`, {
    method: 'DELETE',
  });
}

export function fetchDailyDashboard(date?: string): Promise<DailyDashboardDto> {
  const qs = date ? `?date=${encodeURIComponent(date)}` : '';
  return apiRequest<DailyDashboardDto>(`/dashboard/daily${qs}`);
}

export function suggestTaskDetails(payload: AiTaskSuggestPayload): Promise<AiTaskSuggestDto> {
  return apiRequest<AiTaskSuggestDto>('/ai/tasks/suggest', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchWeeklyAnalytics(startDate?: string): Promise<WeeklyAnalyticsDto> {
  const qs = startDate ? `?startDate=${encodeURIComponent(startDate)}` : '';
  return apiRequest<WeeklyAnalyticsDto>(`/analytics/weekly${qs}`);
}

export function fetchProductivityAnalytics(
  range: '7d' | '30d' = '7d',
): Promise<ProductivityAnalyticsDto> {
  return apiRequest<ProductivityAnalyticsDto>(`/analytics/productivity?range=${range}`);
}

export async function fetchReminders(params?: {
  status?: ReminderStatus;
  taskId?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<ReminderDto>> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.taskId) query.set('taskId', params.taskId);
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  const result = await requestEnvelope<ReminderDto[], PaginationMeta>(
    `/reminders${qs ? `?${qs}` : ''}`,
  );
  return {
    items: result.data,
    meta: result.meta ?? {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
      total: result.data.length,
      totalPages: 1,
    },
  };
}

export function createReminder(payload: CreateReminderPayload): Promise<ReminderDto> {
  return apiRequest<ReminderDto>('/reminders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateReminder(
  reminderId: string,
  payload: UpdateReminderPayload,
): Promise<ReminderDto> {
  return apiRequest<ReminderDto>(`/reminders/${reminderId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteReminder(reminderId: string): Promise<void> {
  return apiRequest<void>(`/reminders/${reminderId}`, {
    method: 'DELETE',
  });
}

export async function fetchNotifications(params?: {
  unreadOnly?: boolean;
  page?: number;
  limit?: number;
}): Promise<NotificationsListDto> {
  const query = new URLSearchParams();
  if (params?.unreadOnly !== undefined) query.set('unreadOnly', String(params.unreadOnly));
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  const qs = query.toString();
  const result = await requestEnvelope<NotificationsListDto, PaginationMeta>(
    `/notifications${qs ? `?${qs}` : ''}`,
  );
  return {
    ...result.data,
    meta: result.meta ?? {
      page: params?.page ?? 1,
      limit: params?.limit ?? 20,
      total: result.data.notifications.length,
      totalPages: 1,
    },
  };
}

export function markNotificationRead(notificationId: string): Promise<void> {
  return apiRequest<void>(`/notifications/${notificationId}/read`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsRead(): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/notifications/read-all', {
    method: 'PATCH',
  });
}
