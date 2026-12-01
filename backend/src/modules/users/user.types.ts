export interface UserSettingsDto {
  timezone: string;
  dailyGoalMinutes: number;
  weekStartsOn: number;
  inAppReminders: boolean;
}

export interface UserProfileDto {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  settings: UserSettingsDto;
  createdAt: Date;
}

export interface UpdateProfileInput {
  name?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateSettingsInput {
  timezone?: string;
  dailyGoalMinutes?: number;
  weekStartsOn?: number;
  inAppReminders?: boolean;
}
