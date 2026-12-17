import { bucketFor } from './bucket.js';

export interface FlagRules {
  key: string;
  enabled: boolean;
  rolloutPercentage: number;
  allowlist: string[];
}

export type Reason = 'KILL_SWITCH' | 'ALLOWLIST' | 'IN_ROLLOUT' | 'OUTSIDE_ROLLOUT';

export interface Decision {
  userId: string;
  enabled: boolean;
  reason: Reason;
}

/**
 * Decides whether one user sees a feature. The first matching rule wins:
 *   1. kill switch  2. allowlist  3. percentage rollout
 * The kill switch comes first so that "off" means off for everyone in an emergency.
 */
export function evaluateFlag(flag: FlagRules, userId: string): Decision {
  if (!flag.enabled) return { userId, enabled: false, reason: 'KILL_SWITCH' };
  if (flag.allowlist.includes(userId)) return { userId, enabled: true, reason: 'ALLOWLIST' };

  const inRollout = bucketFor(flag.key, userId) < flag.rolloutPercentage;
  return { userId, enabled: inRollout, reason: inRollout ? 'IN_ROLLOUT' : 'OUTSIDE_ROLLOUT' };
}
