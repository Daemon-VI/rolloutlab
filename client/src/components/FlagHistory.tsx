import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Flag, HistoryChange, HistoryEntry } from '../api/types';
import { ErrorNotice } from './ErrorNotice';

const LABELS: Record<HistoryChange['field'], string> = {
  name: 'Name',
  description: 'Description',
  enabled: 'Status',
  rolloutPercentage: 'Rollout',
  allowlist: 'Always on for',
};

function formatValue(value: HistoryChange['before']) {
  if (value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'number') return `${value}%`;
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'No users';
  return value === '' ? 'Empty text' : value;
}

export function FlagHistory({ flag }: { flag: Flag }) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    api.getFlagHistory(flag.key, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setEntries(result);
      },
      (err) => {
        if (!controller.signal.aborted) setError(err);
      },
    );
    return () => controller.abort();
  }, [flag]);

  return (
    <section className="history" aria-labelledby="history-title">
      <h2 id="history-title">Change history</h2>
      <ErrorNotice error={error} />
      {!entries && !error && <p role="status">Loading history…</p>}
      {entries?.length === 0 && <p>No changes recorded yet.</p>}
      <ol>
        {entries?.map(({ _id, actor, action, createdAt, changes }) => (
          <li key={_id}>
            <div className="history-head">
              <span><strong>{actor}</strong> {action} this flag</span>
              <time dateTime={createdAt}>{new Date(createdAt).toLocaleString()}</time>
            </div>
            <table>
              <thead>
                <tr><th scope="col">Field</th><th scope="col">Before</th><th scope="col">After</th></tr>
              </thead>
              <tbody>
                {changes.map(({ field, before, after }) => (
                  <tr key={field}>
                    <th scope="row">{LABELS[field]}</th>
                    <td>{formatValue(before)}</td>
                    <td>{formatValue(after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ol>
    </section>
  );
}
