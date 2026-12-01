import type { Prisma, Task } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import type {
  CreateTaskInput,
  ListTasksQuery,
  PaginatedTasksResult,
  TaskDetailDto,
  TaskDto,
  UpdateTaskInput,
} from './task.types.js';

function mapTask(task: Task, totalTrackedSeconds: number, isTracking: boolean): TaskDto {
  return {
    id: task.id,
    userId: task.userId,
    title: task.title,
    description: task.description,
    rawInput: task.rawInput,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    totalTrackedSeconds,
    isTracking,
  };
}

function buildOrderBy(
  sortBy: ListTasksQuery['sortBy'],
  sortOrder: ListTasksQuery['sortOrder'],
): Prisma.TaskOrderByWithRelationInput[] {
  if (sortBy === 'dueDate') {
    return [{ dueDate: { sort: sortOrder, nulls: 'last' } }, { createdAt: 'desc' }];
  }
  return [{ [sortBy]: sortOrder }];
}

export async function createTask(userId: string, input: CreateTaskInput): Promise<TaskDto> {
  const task = await prisma.task.create({
    data: {
      userId,
      title: input.title,
      description: input.description ?? null,
      rawInput: input.rawInput ?? null,
      priority: input.priority ?? 'MEDIUM',
      status: input.status ?? 'PENDING',
      dueDate: input.dueDate ?? null,
    },
  });

  return mapTask(task, 0, false);
}

export async function listTasks(
  userId: string,
  query: ListTasksQuery,
): Promise<PaginatedTasksResult> {
  const where: Prisma.TaskWhereInput = {
    userId,
    deletedAt: null,
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      orderBy: buildOrderBy(query.sortBy, query.sortOrder),
      skip,
      take: query.limit,
    }),
    prisma.task.count({ where }),
  ]);

  if (tasks.length === 0) {
    return {
      items: [],
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  const taskIds = tasks.map((t) => t.id);

  const [trackedAggregates, activeTimer] = await Promise.all([
    prisma.timeLog.groupBy({
      by: ['taskId'],
      where: {
        userId,
        taskId: { in: taskIds },
        endedAt: { not: null },
      },
      _sum: { durationSeconds: true },
    }),
    prisma.timeLog.findFirst({
      where: { userId, endedAt: null },
      select: { taskId: true },
    }),
  ]);

  const totalsMap = new Map<string, number>();
  for (const row of trackedAggregates) {
    totalsMap.set(row.taskId, row._sum.durationSeconds ?? 0);
  }

  return {
    items: tasks.map((task) =>
      mapTask(task, totalsMap.get(task.id) ?? 0, activeTimer?.taskId === task.id),
    ),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getTaskById(userId: string, taskId: string): Promise<TaskDetailDto> {
  const task = await prisma.task.findFirst({
    where: { id: taskId, userId, deletedAt: null },
  });

  if (!task) {
    throw new AppError(404, 'NOT_FOUND', 'Task not found');
  }

  const [aggregate, activeTimer, recentTimeLogs] = await Promise.all([
    prisma.timeLog.aggregate({
      where: { userId, taskId, endedAt: { not: null } },
      _sum: { durationSeconds: true },
    }),
    prisma.timeLog.findFirst({
      where: { userId, taskId, endedAt: null },
      select: { id: true },
    }),
    prisma.timeLog.findMany({
      where: { userId, taskId },
      orderBy: { startedAt: 'desc' },
      take: 10,
      select: {
        id: true,
        startedAt: true,
        endedAt: true,
        durationSeconds: true,
        notes: true,
      },
    }),
  ]);

  return {
    ...mapTask(task, aggregate._sum.durationSeconds ?? 0, Boolean(activeTimer)),
    recentTimeLogs,
  };
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskDto> {
  const updatedTask = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, userId, deletedAt: null },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    if (input.status === 'COMPLETED') {
      const activeTimer = await tx.timeLog.findFirst({
        where: { userId, taskId, endedAt: null },
        select: { id: true },
      });

      if (activeTimer) {
        throw new AppError(
          409,
          'ACTIVE_TIMER_RUNNING',
          'Stop the active timer before marking this task as Completed',
        );
      }
    }

    let nextCompletedAt: Date | null | undefined = undefined;
    if (input.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
      nextCompletedAt = new Date();
    } else if (
      input.status !== undefined &&
      input.status !== 'COMPLETED' &&
      existing.status === 'COMPLETED'
    ) {
      nextCompletedAt = null;
    }

    return tx.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(nextCompletedAt !== undefined ? { completedAt: nextCompletedAt } : {}),
      },
    });
  });

  const [aggregate, activeTimer] = await Promise.all([
    prisma.timeLog.aggregate({
      where: { userId, taskId, endedAt: { not: null } },
      _sum: { durationSeconds: true },
    }),
    prisma.timeLog.findFirst({
      where: { userId, taskId, endedAt: null },
      select: { id: true },
    }),
  ]);

  return mapTask(updatedTask, aggregate._sum.durationSeconds ?? 0, Boolean(activeTimer));
}

export async function softDeleteTask(userId: string, taskId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, userId, deletedAt: null },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Task not found');
    }

    const activeTimer = await tx.timeLog.findFirst({
      where: { userId, taskId, endedAt: null },
      select: { id: true },
    });

    if (activeTimer) {
      throw new AppError(
        409,
        'ACTIVE_TIMER_RUNNING',
        'Stop the active timer before deleting this task',
      );
    }

    await tx.task.update({
      where: { id: taskId },
      data: { deletedAt: new Date() },
    });

    await tx.reminder.updateMany({
      where: { userId, taskId, status: 'PENDING' },
      data: { status: 'DISMISSED' },
    });
  });
}
