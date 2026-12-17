import type { RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { unauthorized } from '../errors.js';

/** Checks the Bearer token and stores the signed-in email for the audit history. */
export function requireAuth(jwtSecret: string): RequestHandler {
  return (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw unauthorized('Sign in to continue');

    try {
      const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
      res.locals.actor = payload.sub;
    } catch {
      throw unauthorized('Your session has expired. Sign in again');
    }
    next();
  };
}

export const actorOf = (res: Response): string => res.locals.actor;
