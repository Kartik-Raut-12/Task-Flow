import { prisma } from '../../config/database.js';
import {
  clipSessionSeconds,
  getLocalDateString,
  getUtcBoundsForLocalDate,
} from '../../utils/date-range.js';
import type {
  DailyDashboardDto,
  DailyRecentActivityItem,
  DailyTaskSummaryItem,
} from './dashboard.types.js';

export async function getDailyDashboard(
  userId: string,
  dateParam?: string,
): Promise<DailyDashboardDto> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { timezone: true, dailyGoalMinutes: true },
  });

  const timeZone = settings?.timezone ?? 'UTC';
  const dailyGoalMinutes = settings?.dailyGoalMinutes ?? 240;
  const now = new Date();
  const targetDate = dateParam ?? getLocalDateString(now, timeZone);

  const { utcStart, utcEnd } = getUtcBoundsForLocalDate(targetDate, timeZone);

  const [overlappingLogs, statusGroups, completedTasksTodayRows] = await Promise.all([
    prisma.timeLog.findMany({
      where: {
        userId,
        startedAt: { lt: utcEnd },
        OR: [{ endedAt: { gt: utcStart } }, { endedAt: null }],
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            status: true,
            deletedAt: true,
          },
        },
      },
      orderBy: { startedAt: 'desc' },
    }),
    prisma.task.groupBy({
      by: ['status'],
      where: { userId, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        status: 'COMPLETED',
        completedAt: { gte: utcStart, lt: utcEnd },
      },
      select: {
        id: true,
        title: true,
        completedAt: true,
      },
      orderBy: { completedAt: 'desc' },
    }),
  ]);

  let pending = 0;
  let inProgress = 0;
  let totalCompleted = 0;

  for (const group of statusGroups) {
    if (group.status === 'PENDING') pending = group._count._all;
    if (group.status === 'IN_PROGRESS') inProgress = group._count._all;
    if (group.status === 'COMPLETED') totalCompleted = group._count._all;
  }

  let totalTrackedSeconds = 0;
  const taskMap = new Map<string, DailyTaskSummaryItem>();
  const recentActivity: DailyRecentActivityItem[] = [];

  for (const log of overlappingLogs) {
    const clippedSeconds = clipSessionSeconds(log.startedAt, log.endedAt, utcStart, utcEnd, now);
    // Skip active sessions that started after utcEnd or logs with 0 overlap outside target day
    if (clippedSeconds === 0 && (log.startedAt < utcStart || log.startedAt >= utcEnd)) {
      continue;
    }

    totalTrackedSeconds += clippedSeconds;

    const existing = taskMap.get(log.taskId);
    if (existing) {
      existing.trackedSecondsToday += clippedSeconds;
      existing.sessionsCount += 1;
    } else {
      taskMap.set(log.taskId, {
        taskId: log.taskId,
        title: log.task.title,
        status: log.task.status,
        isTaskDeleted: log.task.deletedAt !== null,
        trackedSecondsToday: clippedSeconds,
        sessionsCount: 1,
      });
    }

    if (recentActivity.length < 10) {
      recentActivity.push({
        timeLogId: log.id,
        taskId: log.taskId,
        taskTitle: log.task.title,
        isTaskDeleted: log.task.deletedAt !== null,
        startedAt: log.startedAt,
        endedAt: log.endedAt,
        clippedSecondsToday: clippedSeconds,
        notes: log.notes,
      });
    }
  }

  const tasksWorkedOn = Array.from(taskMap.values()).sort(
    (a, b) => b.trackedSecondsToday - a.trackedSecondsToday,
  );

  return {
    date: targetDate,
    timezone: timeZone,
    totalTrackedSeconds,
    dailyGoalMinutes,
    taskCounts: {
      pending,
      inProgress,
      completedToday: completedTasksTodayRows.length,
      totalCompleted,
    },
    tasksWorkedOn,
    completedTasksToday: completedTasksTodayRows.map((t) => ({
      taskId: t.id,
      title: t.title,
      completedAt: t.completedAt!,
    })),
    recentActivity,
  };
}
