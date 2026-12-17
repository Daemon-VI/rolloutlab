import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, unknownApiRoute } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRoutes } from './routes/auth.js';
import { evaluateRoutes, simulateRoutes } from './routes/evaluate.js';
import { flagRoutes } from './routes/flags.js';

interface AppOptions {
  jwtSecret: string;
  /** Folder with the built React app. Left out in tests, which only use the API. */
  clientDir?: string;
  /** How many reverse proxies sit in front of the app. Leave at 0 when clients connect directly. */
  trustProxyHops?: number;
}

export function createApp({ jwtSecret, clientDir, trustProxyHops = 0 }: AppOptions) {
  const app = express();
  const auth = requireAuth(jwtSecret);

  // Rate limits use the client IP. Trusting a proxy that is not there would let callers fake it.
  app.set('trust proxy', trustProxyHops);
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api/auth', authRoutes(jwtSecret));
  app.use('/api/evaluate', evaluateRoutes());
  app.use('/api/simulate', auth, simulateRoutes);
  app.use('/api/flags', auth, flagRoutes);
  app.use('/api', unknownApiRoute);

  if (clientDir) {
    app.use(express.static(clientDir));
    // React Router owns every other URL, so a refresh on /flags/x must return the app.
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
