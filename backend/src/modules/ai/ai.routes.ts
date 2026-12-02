import { Router } from 'express';
import * as rateLimitModule from 'express-rate-limit';
import { authenticate } from '../../middlewares/authenticate.js';
import { validate } from '../../middlewares/validate.js';
import { resolveModuleDefault } from '../../utils/resolve-default.js';
import { suggestTaskHandler } from './ai.controller.js';
import { suggestTaskSchema } from './ai.validation.js';

const rateLimit = resolveModuleDefault(rateLimitModule);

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
