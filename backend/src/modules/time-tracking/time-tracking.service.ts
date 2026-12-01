import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { AppError } from '../../utils/app-error.js';
import type {
  ActiveTimerDto,
  StartTimerInput,
  StartedTimerDto,
  StopTimerInput,
  StoppedTimerDto,
} from './time-tracking.types.js';

export async function startTimer(
  userId: string,
  input: StartTimerInput,
): Promise<StartedTimerDto> {
  try {
    return await prisma.$transaction(async (tx) => {
      const task = await tx.task.findFirst({
        where: { id: input.taskId, userId, deletedAt: null },
        select: { id: true, title: true, status: true },
      });

      if (!task) {
        throw new AppError(404, 'NOT_FOUND', 'Task not found');
      }

      if (task.status === 'COMPLETED') {
        throw new AppError(
          409,
          'TASK_COMPLETED',
          'Completed tasks cannot be tracked unless reopened',
        );
      }

      const existingActive = await tx.timeLog.findFirst({
        where: { userId, endedAt: null },
        include: { task: { select: { title: true } } },
      });

      if (existingActive) {
        throw new AppError(409, 'ACTIVE_TIMER_EXISTS', 'Another timer is already running', {
          activeTimeLog: {
            id: existingActive.id,
            taskId: existingActive.taskId,
            taskTitle: existingActive.task.title,
            startedAt: existingActive.startedAt.toISOString(),
          },
        });
      }

      if (task.status === 'PENDING') {
        await tx.task.update({
          where: { id: task.id },
          data: { status: 'IN_PROGRESS' },
        });
      }

      const created = await tx.timeLog.create({
        data: {
          userId,
          taskId: task.id,
          startedAt: new Date(),
          endedAt: null,
          durationSeconds: null,
          notes: input.notes ?? null,
        },
      });

      return {
        id: created.id,
        taskId: created.taskId,
        taskTitle: task.title,
        startedAt: created.startedAt,
        endedAt: null,
        notes: created.notes,
      };
    });
  } catch (error) {
    // Handle concurrent Start requests racing on PostgreSQL partial unique index
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const existingActive = await prisma.timeLog.findFirst({
        where: { userId, endedAt: null },
        include: { task: { select: { title: true } } },
      });

      throw new AppError(409, 'ACTIVE_TIMER_EXISTS', 'Another timer is already running', {
        ...(existingActive
          ? {
              activeTimeLog: {
                id: existingActive.id,
                taskId: existingActive.taskId,
                taskTitle: existingActive.task.title,
                startedAt: existingActive.startedAt.toISOString(),
              },
            }
          : {}),
      });
    }
    throw error;
  }
}

export async function stopTimer(
  userId: string,
  input: StopTimerInput = {},
): Promise<StoppedTimerDto> {
  return prisma.$transaction(async (tx) => {
    const active = await tx.timeLog.findFirst({
      where: { userId, endedAt: null },
      include: { task: { select: { title: true } } },
    });

    if (!active) {
      throw new AppError(404, 'NO_ACTIVE_TIMER', 'No active timer found');
    }

    // Ensure endedAt > startedAt to satisfy PostgreSQL CHECK constraint even on sub-ms stops
    const endedAt = new Date(Math.max(Date.now(), active.startedAt.getTime() + 1));
    const durationSeconds = Math.max(
      0,
      Math.round((endedAt.getTime() - active.startedAt.getTime()) / 1000),
    );

    const updated = await tx.timeLog.update({
      where: { id: active.id },
      data: {
        endedAt,
        durationSeconds,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });

    const aggregate = await tx.timeLog.aggregate({
      where: {
        userId,
        taskId: active.taskId,
        endedAt: { not: null },
      },
      _sum: { durationSeconds: true },
    });

    return {
      id: updated.id,
      taskId: updated.taskId,
      taskTitle: active.task.title,
      startedAt: updated.startedAt,
      endedAt: updated.endedAt!,
      durationSeconds: updated.durationSeconds!,
      notes: updated.notes,
      taskTotalTrackedSeconds: aggregate._sum.durationSeconds ?? durationSeconds,
    };
  });
}

export async function getActiveTimer(userId: string): Promise<ActiveTimerDto | null> {
  const active = await prisma.timeLog.findFirst({
    where: { userId, endedAt: null },
    include: { task: { select: { title: true } } },
  });

  if (!active) {
    return null;
  }

  return {
    id: active.id,
    taskId: active.taskId,
    taskTitle: active.task.title,
    startedAt: active.startedAt,
    elapsedSeconds: Math.max(0, Math.floor((Date.now() - active.startedAt.getTime()) / 1000)),
    notes: active.notes,
  };
}
