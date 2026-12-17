import bcrypt from 'bcryptjs';
import { z } from 'zod';

// The dashboard edits the allowlist as one ID per line, so an ID cannot contain a line break.
const userId = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[^\r\n]+$/, 'A user ID cannot contain a line break');
const flagKey = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens');

const rollout = {
  enabled: z.boolean(),
  rolloutPercentage: z.number().int().min(0).max(100),
  allowlist: z
    .array(userId)
    .max(500)
    .transform((ids) => [...new Set(ids)]),
};

const details = {
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500),
};

/** bcrypt silently ignores everything after 72 bytes, so longer passwords are refused. */
export const passwordSchema = z
  .string()
  .min(1)
  .refine((password) => !bcrypt.truncates(password), 'Password is too long');

export const loginSchema = z.strictObject({
  email: z.email(),
  password: passwordSchema,
});

export const createFlagSchema = z.strictObject({
  key: flagKey,
  name: details.name,
  description: details.description.default(''),
  enabled: rollout.enabled.default(false),
  rolloutPercentage: rollout.rolloutPercentage.default(0),
  allowlist: rollout.allowlist.default([]),
});

// The key cannot change: it is part of the hash, so a new key would reshuffle every user.
export const updateFlagSchema = z.strictObject({
  version: z.number().int().positive(),
  name: details.name.optional(),
  description: details.description.optional(),
  enabled: rollout.enabled.optional(),
  rolloutPercentage: rollout.rolloutPercentage.optional(),
  allowlist: rollout.allowlist.optional(),
});

// Sent as ?version=3, so it arrives as text.
export const deleteFlagSchema = z.strictObject({ version: z.coerce.number().int().positive() });

export const evaluateSchema = z.strictObject({ flagKey, userId });

export const simulateSchema = z.strictObject({
  flag: z.strictObject({ key: flagKey, ...rollout }),
  userIds: z.array(userId).min(1).max(500),
});

export type CreateFlagInput = z.infer<typeof createFlagSchema>;
export type UpdateFlagInput = z.infer<typeof updateFlagSchema>;
