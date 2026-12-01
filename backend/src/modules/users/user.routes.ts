import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import {
  getMeHandler,
  getSettingsHandler,
  updateMeHandler,
  updateSettingsHandler,
} from './user.controller.js';
import { updateProfileSchema, updateSettingsSchema } from './user.validation.js';

export const usersRouter = Router();

usersRouter.get('/users/me', authenticate, getMeHandler);
usersRouter.patch(
  '/users/me',
  authenticate,
  validate({ body: updateProfileSchema }),
  updateMeHandler,
);
usersRouter.get('/settings', authenticate, getSettingsHandler);
usersRouter.patch(
  '/settings',
  authenticate,
  validate({ body: updateSettingsSchema }),
  updateSettingsHandler,
);
