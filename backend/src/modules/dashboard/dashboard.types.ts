import type { TaskStatus } from '@prisma/client';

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
  completedAt: Date;
}

export interface DailyRecentActivityItem {
  timeLogId: string;
  taskId: string;
  taskTitle: string;
  isTaskDeleted: boolean;
  startedAt: Date;
  endedAt: Date | null;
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
