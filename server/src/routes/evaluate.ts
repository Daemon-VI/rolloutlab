import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { evaluateFlag } from '../domain/evaluate.js';
import { ApiError } from '../errors.js';
import { evaluateSchema, simulateSchema } from '../schemas/requests.js';
import { getFlag } from '../services/flagService.js';

/** Public: the endpoint other applications call to ask about one user. */
export function evaluateRoutes() {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    handler: (_req, _res, next) => next(new ApiError(429, 'RATE_LIMITED', 'Too many requests. Slow down')),
  });

  router.post('/', limiter, async (req, res) => {
    const { flagKey, userId } = evaluateSchema.parse(req.body);
    const { enabled } = evaluateFlag(await getFlag(flagKey), userId);
    res.json({ flagKey, userId, enabled });
  });

  return router;
}

/** Admin only: previews unsaved settings for many users without touching the database. */
export const simulateRoutes = Router();

simulateRoutes.post('/', (req, res) => {
  const { flag, userIds } = simulateSchema.parse(req.body);
  res.json(userIds.map((userId) => evaluateFlag(flag, userId)));
});
