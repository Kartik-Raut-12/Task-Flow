import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  createTaskHandler,
  deleteTaskHandler,
  getTaskHandler,
  listTasksHandler,
  updateTaskHandler,
} from './task.controller.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdParamsSchema,
  updateTaskSchema,
} from './task.validation.js';

export const tasksRouter = Router();

tasksRouter.post('/tasks', authenticate, validate({ body: createTaskSchema }), createTaskHandler);
tasksRouter.get('/tasks', authenticate, validate({ query: listTasksQuerySchema }), listTasksHandler);
tasksRouter.get('/tasks/:id', authenticate, validate({ params: taskIdParamsSchema }), getTaskHandler);
tasksRouter.patch(
  '/tasks/:id',
  authenticate,
  validate({ params: taskIdParamsSchema, body: updateTaskSchema }),
  updateTaskHandler,
);
tasksRouter.delete(
  '/tasks/:id',
  authenticate,
  validate({ params: taskIdParamsSchema }),
  deleteTaskHandler,
);
