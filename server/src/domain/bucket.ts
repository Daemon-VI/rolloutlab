import { createHash } from 'node:crypto';

export const BUCKET_COUNT = 100;

/**
 * Places a user in a bucket from 0 to 99 for one flag.
 * A flag at N% is on for every user whose bucket is below N.
 *
 * Hashing keeps the answer stable without storing anything per user. Including the flag key
 * means different flags pick different early users.
 */
export function bucketFor(flagKey: string, userId: string): number {
  const digest = createHash('sha256').update(`${flagKey}:${userId}`).digest();
  return digest.readUInt32BE(0) % BUCKET_COUNT;
}
