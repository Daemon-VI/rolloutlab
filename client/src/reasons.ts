import type { Decision } from './api/types';

export const REASONS: Record<Decision['reason'], string> = {
  KILL_SWITCH: 'the flag is off for everyone',
  ALLOWLIST: 'this user is on the always-on list',
  IN_ROLLOUT: 'this user is inside the rollout percentage',
  OUTSIDE_ROLLOUT: 'this user is outside the rollout percentage',
};
