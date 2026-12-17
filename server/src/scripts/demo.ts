import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { upsertAdmin } from '../services/authService.js';
import { addSampleFlags } from './sampleData.js';

// Runs the whole app with a temporary database, so it can be tried without installing MongoDB.
const DEMO = { email: 'demo@example.com', password: 'demo-password' };
const port = Number(process.env.PORT ?? 4000);

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
await connectDb(mongo.getUri('rolloutlab'));
await upsertAdmin(DEMO.email, DEMO.password);
await addSampleFlags(DEMO.email);

const clientDir = fileURLToPath(new URL('../../../client/dist', import.meta.url));
createApp({ jwtSecret: randomBytes(32).toString('hex'), clientDir }).listen(port, '127.0.0.1', () => {
  console.log(`Open http://localhost:${port} and sign in as ${DEMO.email} / ${DEMO.password}`);
  console.log('Data is temporary and disappears when you stop this command.');
});
