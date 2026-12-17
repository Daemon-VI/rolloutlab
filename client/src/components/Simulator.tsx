import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Decision, FlagRules } from '../api/types';
import { ErrorNotice } from './ErrorNotice';

const USERS = Array.from({ length: 100 }, (_, i) => `user-${String(i + 1).padStart(3, '0')}`);
const DEBOUNCE_MS = 100;

const REASONS: Record<Decision['reason'], string> = {
  KILL_SWITCH: 'the flag is off for everyone',
  ALLOWLIST: 'this user is on the always-on list',
  IN_ROLLOUT: 'this user is inside the rollout percentage',
  OUTSIDE_ROLLOUT: 'this user is outside the rollout percentage',
};

/** Asks the server to evaluate the sample users, so the browser never copies the rollout rules. */
function useDecisions(rules: FlagRules) {
  const { key, enabled, rolloutPercentage, allowlist } = rules;
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.simulate({ key, enabled, rolloutPercentage, allowlist }, USERS, controller.signal).then(
        (result) => {
          setDecisions(result);
          setError(null);
        },
        (err) => {
          if (!controller.signal.aborted) setError(err);
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, enabled, rolloutPercentage, allowlist]);

  return { decisions, error };
}

function cellState(now: boolean, saved: boolean) {
  if (now && !saved) return 'added';
  if (!now && saved) return 'removed';
  return now ? 'on' : 'off';
}

export function Simulator({ saved, draft }: { saved: FlagRules; draft: FlagRules }) {
  const current = useDecisions(saved);
  const preview = useDecisions(draft);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const cells = preview.decisions.map((decision, i) => ({
    ...decision,
    state: cellState(decision.enabled, current.decisions[i]?.enabled ?? decision.enabled),
  }));
  const count = (state: string) => cells.filter((cell) => cell.state === state).length;
  const selected = cells.find((cell) => cell.userId === selectedId);

  return (
    <section>
      <h2>{cells.filter((cell) => cell.enabled).length} of {USERS.length} sample users get this feature</h2>
      <ErrorNotice error={current.error ?? preview.error} />
      <div className="users">
        {cells.map(({ userId, enabled, state }) => (
          <button
            key={userId}
            className={`user ${state}`}
            aria-pressed={userId === selectedId}
            aria-label={`${userId}, ${enabled ? 'on' : 'off'}`}
            title={userId}
            onClick={() => setSelectedId(userId)}
          />
        ))}
      </div>
      <p className="legend">
        <span className="user on" /> On
        <span className="user added" /> Added by this change ({count('added')})
        <span className="user removed" /> Removed ({count('removed')})
        <span className="user off" /> Off
      </p>
      <p aria-live="polite">
        {selected
          ? `${selected.userId} is ${selected.enabled ? 'on' : 'off'}: ${REASONS[selected.reason]}.`
          : 'Select a square to see why that user is on or off.'}
      </p>
    </section>
  );
}
