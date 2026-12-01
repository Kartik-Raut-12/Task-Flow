import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { suggestTaskHandler } from './ai.controller.js';
import { suggestTaskSchema } from './ai.validation.js';

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? 'anonymous',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many AI suggestion requests, please wait a minute',
    },
  },
});

export const aiRouter = Router();

aiRouter.post(
  '/ai/tasks/suggest',
  authenticate,
  aiRateLimiter,
  validate({ body: suggestTaskSchema }),
  suggestTaskHandler,
);
