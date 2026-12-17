import { describe, expect, it } from 'vitest';
import { bucketFor } from '../src/domain/bucket.js';
import { evaluateFlag, type FlagRules } from '../src/domain/evaluate.js';

const users = Array.from({ length: 10_000 }, (_, i) => `user-${i}`);
const flag = (overrides: Partial<FlagRules> = {}): FlagRules => ({
  key: 'new-checkout',
  enabled: true,
  rolloutPercentage: 0,
  allowlist: [],
  ...overrides,
});
const enabledAt = (rolloutPercentage: number) =>
  users.filter((id) => evaluateFlag(flag({ rolloutPercentage }), id).enabled);

describe('bucketFor', () => {
  it('always returns a whole number from 0 to 99', () => {
    const buckets = users.map((id) => bucketFor('new-checkout', id));
    expect(buckets.filter((b) => !Number.isInteger(b) || b < 0 || b > 99)).toEqual([]);
  });

  it('gives the same user the same bucket every time', () => {
    expect(bucketFor('new-checkout', 'priya')).toBe(bucketFor('new-checkout', 'priya'));
  });

  it('gives a user independent buckets for different flags', () => {
    const matching = users.filter((id) => bucketFor('flag-a', id) === bucketFor('flag-b', id));
    expect(matching.length / users.length).toBeLessThan(0.03);
  });
});

describe('percentage rollout', () => {
  it('turns on close to the requested share of users', () => {
    const share = enabledAt(25).length / users.length;
    expect(share).toBeGreaterThan(0.23);
    expect(share).toBeLessThan(0.27);
  });

  it('never removes a user when the percentage goes up', () => {
    const atFifty = new Set(enabledAt(50));
    expect(enabledAt(10).filter((id) => !atFifty.has(id))).toEqual([]);
  });

  it('covers nobody at 0% and everybody at 100%', () => {
    expect(enabledAt(0)).toHaveLength(0);
    expect(enabledAt(100)).toHaveLength(users.length);
  });
});

describe('rule order', () => {
  it('lets the kill switch beat the allowlist and a full rollout', () => {
    const rules = flag({ enabled: false, rolloutPercentage: 100, allowlist: ['priya'] });
    expect(evaluateFlag(rules, 'priya')).toEqual({ userId: 'priya', enabled: false, reason: 'KILL_SWITCH' });
  });

  it('lets the allowlist beat a 0% rollout', () => {
    expect(evaluateFlag(flag({ allowlist: ['priya'] }), 'priya').reason).toBe('ALLOWLIST');
  });
});
