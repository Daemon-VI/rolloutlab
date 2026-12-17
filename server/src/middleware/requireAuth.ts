import type { RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { unauthorized } from '../errors.js';
import { User } from '../models/User.js';

/** Checks the Bearer token and stores the signed-in email for the audit history. */
export function requireAuth(jwtSecret: string): RequestHandler {
  return async (req, res, next) => {
    const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) throw unauthorized('Sign in to continue');

    const expired = () => unauthorized('Your session has expired. Sign in again');
    let payload;
    try {
      payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw expired();
    }
    if (typeof payload === 'string' || typeof payload.sub !== 'string' ||
        typeof payload.userId !== 'string' || !Number.isSafeInteger(payload.tokenVersion) ||
        typeof payload.exp !== 'number') throw expired();

    const user = await User.findOne({ email: payload.sub }).select('email tokenVersion');
    if (!user || user._id.toString() !== payload.userId || user.tokenVersion !== payload.tokenVersion) {
      throw expired();
    }
    res.locals.actor = user.email;
    next();
  };
}

export const actorOf = (res: Response): string => res.locals.actor;
