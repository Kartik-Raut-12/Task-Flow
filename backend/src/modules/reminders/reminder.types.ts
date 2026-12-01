import type { ReminderStatus } from '@prisma/client';

export interface ReminderDto {
  id: string;
  userId: string;
  taskId: string;
  taskTitle: string;
  remindAt: Date;
  message: string | null;
  status: ReminderStatus;
  triggeredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateReminderInput {
  taskId: string;
  remindAt: Date;
  message?: string | null;
}

export interface UpdateReminderInput {
  remindAt?: Date;
  message?: string | null;
  status?: 'PENDING' | 'DISMISSED';
}

export interface ListRemindersQuery {
  status?: ReminderStatus;
  taskId?: string;
}
