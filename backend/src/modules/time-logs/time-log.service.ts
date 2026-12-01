import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import { getUtcBoundsForLocalDate, isDateOnlyString } from '../../utils/date-range.js';
import type {
  ListTimeLogsQuery,
  PaginatedTimeLogsResult,
  TimeLogDto,
  UpdateTimeLogInput,
} from './time-log.types.js';

type TimeLogWithTask = Prisma.TimeLogGetPayload<{
  include: { task: { select: { title: true; deletedAt: true } } };
}>;

function mapTimeLog(row: TimeLogWithTask): TimeLogDto {
  return {
    id: row.id,
    userId: row.userId,
    taskId: row.taskId,
    taskTitle: row.task.title,
    isTaskDeleted: row.task.deletedAt !== null,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    durationSeconds: row.durationSeconds,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function resolveRangeBound(value: string, timeZone: string, bound: 'start' | 'end'): Date {
  if (isDateOnlyString(value)) {
    const bounds = getUtcBoundsForLocalDate(value, timeZone);
    return bound === 'start' ? bounds.utcStart : bounds.utcEnd;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, 'INVALID_DATE_RANGE', `Invalid date parameter: ${value}`);
  }
  return parsed;
}

export async function listTimeLogs(
  userId: string,
  query: ListTimeLogsQuery,
): Promise<PaginatedTimeLogsResult> {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  const timeZone = settings?.timezone ?? 'UTC';

  const utcFrom = query.from ? resolveRangeBound(query.from, timeZone, 'start') : undefined;
  const utcTo = query.to ? resolveRangeBound(query.to, timeZone, 'end') : undefined;

  if (utcFrom && utcTo && utcFrom.getTime() >= utcTo.getTime()) {
    throw new AppError(400, 'INVALID_DATE_RANGE', '`from` must be earlier than `to`');
  }

  const where: Prisma.TimeLogWhereInput = {
    userId,
    ...(query.taskId ? { taskId: query.taskId } : {}),
    ...(query.includeActive ? {} : { endedAt: { not: null } }),
    ...(utcFrom
      ? {
          OR: [{ endedAt: { gt: utcFrom } }, { endedAt: null }],
        }
      : {}),
    ...(utcTo ? { startedAt: { lt: utcTo } } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    prisma.timeLog.findMany({
      where,
      include: { task: { select: { title: true, deletedAt: true } } },
      orderBy: { startedAt: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.timeLog.count({ where }),
  ]);

  return {
    items: rows.map(mapTimeLog),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getTimeLogById(userId: string, timeLogId: string): Promise<TimeLogDto> {
  const row = await prisma.timeLog.findFirst({
    where: { id: timeLogId, userId },
    include: { task: { select: { title: true, deletedAt: true } } },
  });

  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Time log not found');
  }

  return mapTimeLog(row);
}

export async function updateTimeLog(
  userId: string,
  timeLogId: string,
  input: UpdateTimeLogInput,
): Promise<TimeLogDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.timeLog.findFirst({
      where: { id: timeLogId, userId },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Time log not found');
    }

    if (existing.endedAt === null) {
      throw new AppError(
        409,
        'ACTIVE_TIMER_IMMUTABLE',
        'Active timer sessions cannot be edited while running',
      );
    }

    const nextStart = input.startedAt ?? existing.startedAt;
    const nextEnd = input.endedAt ?? existing.endedAt;

    if (nextEnd.getTime() <= nextStart.getTime()) {
      throw new AppError(
        400,
        'INVALID_DATE_RANGE',
        'End time must be strictly after start time',
      );
    }

    if (nextEnd.getTime() > Date.now()) {
      throw new AppError(
        400,
        'INVALID_DATE_RANGE',
        'Time logs cannot extend into the future',
      );
    }

    // Prevent overlap with any other session (completed or currently running)
    const overlapping = await tx.timeLog.findFirst({
      where: {
        userId,
        id: { not: timeLogId },
        startedAt: { lt: nextEnd },
        OR: [{ endedAt: { gt: nextStart } }, { endedAt: null }],
      },
      select: { id: true, startedAt: true, endedAt: true },
    });

    if (overlapping) {
      throw new AppError(
        409,
        'TIME_LOG_OVERLAP',
        'Time log interval overlaps with an existing tracking session',
      );
    }

    const durationSeconds = Math.round((nextEnd.getTime() - nextStart.getTime()) / 1000);

    const updated = await tx.timeLog.update({
      where: { id: timeLogId },
      data: {
        ...(input.startedAt !== undefined ? { startedAt: nextStart } : {}),
        ...(input.endedAt !== undefined ? { endedAt: nextEnd } : {}),
        durationSeconds,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      include: { task: { select: { title: true, deletedAt: true } } },
    });

    return mapTimeLog(updated);
  });
}

export async function deleteTimeLog(userId: string, timeLogId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.timeLog.findFirst({
      where: { id: timeLogId, userId },
      select: { id: true, endedAt: true },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Time log not found');
    }

    if (existing.endedAt === null) {
      throw new AppError(
        409,
        'ACTIVE_TIMER_IMMUTABLE',
        'Active timer sessions cannot be deleted while running',
      );
    }

    await tx.timeLog.delete({
      where: { id: timeLogId },
    });
  });
}
