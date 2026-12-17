import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api } from '../api/client';
import type { Flag } from '../api/types';
import { ErrorNotice } from '../components/ErrorNotice';
import { FlagEditor } from '../components/FlagEditor';

export function FlagPage() {
  const key = useParams().key!;
  const [flag, setFlag] = useState<Flag | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    api.getFlag(key).then(setFlag, setError);
  }, [key]);
  useEffect(load, [load]);

  return (
    <>
      <Link to="/" className="back">All flags</Link>
      <ErrorNotice error={error} />
      {!flag && !error && <p>Loading flag…</p>}
      {/* A new version remounts the editor, so its draft always starts from what is saved. */}
      {flag && <FlagEditor key={`${flag.key}-${flag.version}`} flag={flag} onSaved={setFlag} onReload={load} />}
    </>
  );
}
