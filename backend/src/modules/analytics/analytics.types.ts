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
