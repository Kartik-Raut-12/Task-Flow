export interface TimeLogDto {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  isTaskDeleted: boolean;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListTimeLogsQuery {
  taskId?: string;
  from?: string;
  to?: string;
  includeActive: boolean;
  page: number;
  limit: number;
}

export interface UpdateTimeLogInput {
  startedAt?: Date;
  endedAt?: Date;
  notes?: string | null;
}

export interface PaginatedTimeLogsResult {
  items: TimeLogDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
