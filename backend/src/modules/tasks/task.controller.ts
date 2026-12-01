import type { Request, Response } from 'express';
import { AppError } from '../../utils/app-error.js';
import { asyncHandler } from '../../utils/async-handler.js';
import {
  createTask,
  getTaskById,
  listTasks,
  softDeleteTask,
  updateTask,
} from './task.service.js';
import type { ListTasksQuery } from './task.types.js';

function requireUserId(req: Request): string {
  if (!req.user?.id) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  return req.user.id;
}

export const createTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const task = await createTask(requireUserId(req), req.body);
  res.status(201).json({ success: true, data: task });
});

export const listTasksHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListTasksQuery;
  const result = await listTasks(requireUserId(req), query);
  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
});

export const getTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const task = await getTaskById(requireUserId(req), req.params.id!);
  res.status(200).json({ success: true, data: task });
});

export const updateTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  const task = await updateTask(requireUserId(req), req.params.id!, req.body);
  res.status(200).json({ success: true, data: task });
});

export const deleteTaskHandler = asyncHandler(async (req: Request, res: Response) => {
  await softDeleteTask(requireUserId(req), req.params.id!);
  res.status(204).send();
});
