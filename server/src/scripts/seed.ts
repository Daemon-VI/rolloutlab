import mongoose from 'mongoose';
import { z } from 'zod';
import { loadConfig } from '../config.js';
import { connectDb } from '../db.js';
import { passwordSchema } from '../schemas/requests.js';
import { upsertAdmin } from '../services/authService.js';
import { addSampleFlags } from './sampleData.js';

const admin = z
  .object({ ADMIN_EMAIL: z.email(), ADMIN_PASSWORD: z.string().min(8).pipe(passwordSchema) })
  .parse(process.env);

await connectDb(loadConfig().MONGODB_URI);
await upsertAdmin(admin.ADMIN_EMAIL, admin.ADMIN_PASSWORD);
await addSampleFlags(admin.ADMIN_EMAIL);
await mongoose.disconnect();
console.log(`Ready. Sign in as ${admin.ADMIN_EMAIL}`);
