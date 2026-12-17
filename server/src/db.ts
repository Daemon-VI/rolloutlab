import mongoose from 'mongoose';
import { AuditEntry } from './models/AuditEntry.js';
import { Flag } from './models/Flag.js';
import { User } from './models/User.js';

export async function connectDb(uri: string) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  // Wait for the unique indexes, otherwise early requests could create duplicates.
  await Promise.all([Flag.init(), AuditEntry.init(), User.init()]);
}
