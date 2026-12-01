import { prisma } from '../../config/database.js';
import {
  addDaysToLocalDate,
  clipSessionSeconds,
  getDayLabel,
  getLocalDateString,
  getUtcBoundsForLocalDate,
  getWeekStartDate,
} from '../../utils/date-range.js';
import type {
  ProductivityAnalyticsDto,
  ProductivityTaskItem,
  WeeklyAnalyticsDto,
  WeeklyDailyBreakdownItem,
} from './analytics.types.js';

export async function getWeeklyAnalytics(
  userId: string,
  startDateParam?: string,
): Promise<WeeklyAnalyticsDto> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { timezone: true, weekStartsOn: true },
  });

  const timeZone = settings?.timezone ?? 'UTC';
  const weekStartsOn = settings?.weekStartsOn === 0 ? 0 : 1;
  const now = new Date();

  const weekStart = startDateParam ?? getWeekStartDate(now, timeZone, weekStartsOn);

  const dayWindows = Array.from({ length: 7 }, (_, index) => {
    const dateStr = addDaysToLocalDate(weekStart, index, timeZone);
    const bounds = getUtcBoundsForLocalDate(dateStr, timeZone);
    return {
      date: dateStr,
      dayLabel: getDayLabel(dateStr, timeZone),
      utcStart: bounds.utcStart,
      utcEnd: bounds.utcEnd,
    };
  });

  const firstDay = dayWindows[0]!;
  const lastDay = dayWindows[6]!;

  const [overlappingLogs, completedTasks] = await Promise.all([
    prisma.timeLog.findMany({
      where: {
        userId,
        startedAt: { lt: lastDay.utcEnd },
        OR: [{ endedAt: { gt: firstDay.utcStart } }, { endedAt: null }],
      },
      select: {
        id: true,
        startedAt: true,
        endedAt: true,
      },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        status: 'COMPLETED',
        completedAt: { gte: firstDay.utcStart, lt: lastDay.utcEnd },
      },
      select: {
        id: true,
        completedAt: true,
      },
    }),
  ]);

  let totalTrackedSeconds = 0;
  let completedTasksCount = 0;

  const dailyBreakdown: WeeklyDailyBreakdownItem[] = dayWindows.map((day) => {
    let trackedSeconds = 0;
    let sessionsCount = 0;

    for (const log of overlappingLogs) {
      const clipped = clipSessionSeconds(log.startedAt, log.endedAt, day.utcStart, day.utcEnd, now);
      const startedToday =
        log.startedAt.getTime() >= day.utcStart.getTime() &&
        log.startedAt.getTime() < day.utcEnd.getTime();
      if (clipped > 0 || startedToday) {
        trackedSeconds += clipped;
        sessionsCount += 1;
      }
    }

    const dayCompleted = completedTasks.filter(
      (t) =>
        t.completedAt &&
        t.completedAt.getTime() >= day.utcStart.getTime() &&
        t.completedAt.getTime() < day.utcEnd.getTime(),
    ).length;

    totalTrackedSeconds += trackedSeconds;
    completedTasksCount += dayCompleted;

    return {
      date: day.date,
      dayLabel: day.dayLabel,
      trackedSeconds,
      sessionsCount,
      completedTasksCount: dayCompleted,
    };
  });

  return {
    weekStart: firstDay.date,
    weekEnd: lastDay.date,
    timezone: timeZone,
    totalTrackedSeconds,
    averageDailySeconds: Math.round(totalTrackedSeconds / 7),
    completedTasksCount,
    dailyBreakdown,
  };
}

export async function getProductivityAnalytics(
  userId: string,
  range: '7d' | '30d' = '7d',
): Promise<ProductivityAnalyticsDto> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { timezone: true },
  });

  const timeZone = settings?.timezone ?? 'UTC';
  const now = new Date();
  const todayStr = getLocalDateString(now, timeZone);
  const days = range === '30d' ? 30 : 7;
  const startStr = addDaysToLocalDate(todayStr, -(days - 1), timeZone);

  const { utcStart } = getUtcBoundsForLocalDate(startStr, timeZone);
  const { utcEnd } = getUtcBoundsForLocalDate(todayStr, timeZone);

  const overlappingLogs = await prisma.timeLog.findMany({
    where: {
      userId,
      startedAt: { lt: utcEnd },
      OR: [{ endedAt: { gt: utcStart } }, { endedAt: null }],
    },
    include: {
      task: {
        select: {
          title: true,
          priority: true,
          deletedAt: true,
        },
      },
    },
  });

  let totalTrackedSeconds = 0;
  const byPriority = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  const taskMap = new Map<
    string,
    { taskId: string; title: string; isTaskDeleted: boolean; trackedSeconds: number }
  >();

  for (const log of overlappingLogs) {
    const clipped = clipSessionSeconds(log.startedAt, log.endedAt, utcStart, utcEnd, now);
    if (clipped <= 0) {
      continue;
    }

    totalTrackedSeconds += clipped;
    byPriority[log.task.priority] += clipped;

    const existing = taskMap.get(log.taskId);
    if (existing) {
      existing.trackedSeconds += clipped;
    } else {
      taskMap.set(log.taskId, {
        taskId: log.taskId,
        title: log.task.title,
        isTaskDeleted: log.task.deletedAt !== null,
        trackedSeconds: clipped,
      });
    }
  }

  const byTask: ProductivityTaskItem[] = Array.from(taskMap.values())
    .sort((a, b) => b.trackedSeconds - a.trackedSeconds)
    .map((item) => ({
      ...item,
      percentage:
        totalTrackedSeconds > 0
          ? Math.round((item.trackedSeconds / totalTrackedSeconds) * 1000) / 10
          : 0,
    }));

  return {
    range,
    timezone: timeZone,
    totalTrackedSeconds,
    byTask,
    byPriority,
  };
}
