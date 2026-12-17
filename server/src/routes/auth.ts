import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../errors.js';
import { loginSchema } from '../schemas/requests.js';
import { login } from '../services/authService.js';

export function authRoutes(jwtSecret: string) {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    skipSuccessfulRequests: true,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'RATE_LIMITED', 'Too many sign-in attempts. Try again in 15 minutes')),
  });

  router.post('/login', limiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    res.json(await login(email, password, jwtSecret));
  });

  return router;
}
