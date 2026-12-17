import { isDeepStrictEqual } from 'node:util';
import mongoose from 'mongoose';
import { conflict, notFound } from '../errors.js';
import { AuditEntry } from '../models/AuditEntry.js';
import { Flag } from '../models/Flag.js';
import type { CreateFlagInput, UpdateFlagInput } from '../schemas/requests.js';

const AUDITED_FIELDS = ['name', 'description', 'enabled', 'rolloutPercentage', 'allowlist'] as const;
const HISTORY_LIMIT = 100;

type Audited = Partial<Record<(typeof AUDITED_FIELDS)[number], unknown>>;

function diff(before: Audited, after: Audited) {
  return AUDITED_FIELDS.filter((field) => !isDeepStrictEqual(before[field], after[field])).map((field) => ({
    field,
    before: before[field],
    after: after[field],
  }));
}

const isDuplicateKey = (err: unknown) => err instanceof mongoose.mongo.MongoServerError && err.code === 11000;

const staleVersion = () => conflict('Someone else changed this flag. Reload it and try again');

export const listFlags = () => Flag.find().sort({ updatedAt: -1 }).lean();

export async function getFlag(key: string) {
  const flag = await Flag.findOne({ key }).lean();
  if (!flag) throw notFound(`Flag "${key}" does not exist`);
  return flag;
}

// Each write and its audit entry share a transaction: either both are saved or neither is.

export async function createFlag(input: CreateFlagInput, actor: string) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      const [flag] = await Flag.create([input], { session });
      await AuditEntry.create([{ flagKey: input.key, action: 'created', actor, changes: diff({}, input) }], { session });
      return flag!.toObject();
    });
  } catch (err) {
    if (isDuplicateKey(err)) throw conflict(`A flag with the key "${input.key}" already exists`);
    throw err;
  }
}

export async function updateFlag(key: string, { version, ...changes }: UpdateFlagInput, actor: string) {
  return mongoose.connection.transaction(async (session) => {
    const before = await Flag.findOne({ key }).session(session).lean();
    if (!before) throw notFound(`Flag "${key}" does not exist`);
    if (before.version !== version) throw staleVersion();

    const changedFields = diff(before, { ...before, ...changes });
    if (changedFields.length === 0) return before;

    // If another save lands after the read above, MongoDB aborts and retries this transaction,
    // and the version check then rejects it.
    const after = await Flag.findOneAndUpdate(
      { key, version },
      { $set: changes, $inc: { version: 1 } },
      { session, returnDocument: 'after', runValidators: true },
    ).lean();

    await AuditEntry.create([{ flagKey: key, action: 'updated', actor, changes: changedFields }], { session });
    return after;
  });
}

export async function deleteFlag(key: string, version: number, actor: string) {
  await mongoose.connection.transaction(async (session) => {
    const flag = await Flag.findOne({ key }).session(session).lean();
    if (!flag) throw notFound(`Flag "${key}" does not exist`);
    if (flag.version !== version) throw staleVersion();

    await Flag.deleteOne({ key, version }, { session });
    await AuditEntry.create([{ flagKey: key, action: 'deleted', actor, changes: diff(flag, {}) }], { session });
  });
}

export const listHistory = (flagKey: string) =>
  AuditEntry.find({ flagKey }).sort({ createdAt: -1 }).limit(HISTORY_LIMIT).lean();
