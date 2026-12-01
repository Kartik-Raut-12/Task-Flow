import type { TaskPriority, TaskStatus } from '@prisma/client';

export interface TaskDto {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  rawInput: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  totalTrackedSeconds: number;
  isTracking: boolean;
}

export interface TaskRecentLogDto {
  id: string;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number | null;
  notes: string | null;
}

export interface TaskDetailDto extends TaskDto {
  recentTimeLogs: TaskRecentLogDto[];
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  rawInput?: string | null;
  priority?: TaskPriority;
  status?: 'PENDING' | 'IN_PROGRESS';
  dueDate?: Date | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  dueDate?: Date | null;
}

export interface ListTasksQuery {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
  sortBy: 'createdAt' | 'updatedAt' | 'dueDate' | 'priority';
  sortOrder: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface PaginatedTasksResult {
  items: TaskDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
