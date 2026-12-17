import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client';
import type { Flag } from '../api/types';
import { CreateFlagForm } from '../components/CreateFlagForm';
import { ErrorNotice } from '../components/ErrorNotice';

function status(flag: Flag) {
  if (!flag.enabled) return 'Off for everyone';
  if (flag.rolloutPercentage === 100) return 'On for everyone';
  const extra = flag.allowlist.length;
  return `On for ${flag.rolloutPercentage}% of users${extra ? ` + ${extra} always on` : ''}`;
}

export function FlagsPage() {
  const [flags, setFlags] = useState<Flag[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.listFlags().then(setFlags, setError);
  }, []);

  return (
    <>
      <div className="page-head">
        <h1>Feature flags</h1>
        {!creating && <button onClick={() => setCreating(true)}>New flag</button>}
      </div>
      {creating && <CreateFlagForm onCancel={() => setCreating(false)} />}
      <ErrorNotice error={error} />
      {!flags && !error && <p>Loading flags…</p>}
      {flags?.length === 0 && <p>No flags yet. Create one to start a gradual release.</p>}
      <ul className="flags">
        {flags?.map((flag) => (
          <li key={flag.key}>
            <Link to={`/flags/${flag.key}`}>
              <span className="flag-name">{flag.name}<code>{flag.key}</code></span>
              <span className="track" aria-hidden="true">
                <span className={flag.enabled ? 'fill' : 'fill off'} style={{ width: `${flag.rolloutPercentage}%` }} />
              </span>
              <span className="flag-status">{status(flag)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
