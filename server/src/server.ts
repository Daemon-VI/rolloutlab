import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { connectDb } from './db.js';

const config = loadConfig();
await connectDb(config.MONGODB_URI);

const clientDir = fileURLToPath(new URL('../../client/dist', import.meta.url));
const app = createApp({
  jwtSecret: config.JWT_SECRET,
  clientDir,
  trustProxyHops: config.TRUST_PROXY_HOPS,
});
const server = app.listen(config.PORT, () => console.log(`RolloutLab is running on port ${config.PORT}`));

process.on('SIGTERM', () => {
  server.close(() => void mongoose.disconnect());
});
