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

type HistoryField = 'name' | 'description' | 'enabled' | 'rolloutPercentage' | 'allowlist';

export interface HistoryChange {
  field: HistoryField;
  before?: Flag[HistoryField];
  after?: Flag[HistoryField];
}

export interface HistoryEntry {
  _id: string;
  flagKey: string;
  action: 'created' | 'updated' | 'deleted';
  actor: string;
  createdAt: string;
  changes: HistoryChange[];
}

export interface Decision {
  userId: string;
  enabled: boolean;
  reason: 'KILL_SWITCH' | 'ALLOWLIST' | 'IN_ROLLOUT' | 'OUTSIDE_ROLLOUT';
}

export type PublicDecision = Pick<Decision, 'userId' | 'enabled'> & { flagKey: string };

export interface Session {
  token: string;
  email: string;
}
