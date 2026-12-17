export interface Flag {
  key: string;
  name: string;
  description: string;
  enabled: boolean;
  rolloutPercentage: number;
  allowlist: string[];
  version: number;
  updatedAt: string;
}

export type FlagRules = Pick<Flag, 'key' | 'enabled' | 'rolloutPercentage' | 'allowlist'>;

export interface Decision {
  userId: string;
  enabled: boolean;
  reason: 'KILL_SWITCH' | 'ALLOWLIST' | 'IN_ROLLOUT' | 'OUTSIDE_ROLLOUT';
}

export interface Session {
  token: string;
  email: string;
}
