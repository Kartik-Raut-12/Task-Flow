import type {
  HealthStatus,
  UpdateProfilePayload,
  UpdateSettingsPayload,
  UserProfile,
  UserSettings,
} from '../types/api';
import { supabase } from './supabase';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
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

  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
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
    return undefined as T;
  }

  const payload = (await response.json()) as ApiSuccessResponse<T> | ApiErrorResponse;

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

  return payload.data;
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
