import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../errors.js';

export const unknownApiRoute: RequestHandler = (req) => {
  throw new ApiError(404, 'NOT_FOUND', `No API route for ${req.method} ${req.originalUrl}`);
};

/** Every error leaves the API as { error: { code, message, fields? } }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    const fields = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    res.status(400).json({ error: { code: 'VALIDATION', message: 'Some fields are invalid', fields } });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  // express.json() marks its own client errors, such as malformed JSON, with a 4xx status.
  if (err?.expose === true && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: { code: 'BAD_REQUEST', message: 'The request body could not be read' } });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
};
