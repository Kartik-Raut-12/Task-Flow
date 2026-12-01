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
