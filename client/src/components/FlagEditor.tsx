import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, RequestError, type FlagChanges } from '../api/client';
import type { Flag } from '../api/types';
import { ErrorNotice } from './ErrorNotice';
import { Simulator } from './Simulator';

interface Props {
  flag: Flag;
  onSaved: (flag: Flag) => void;
  onReload: () => void;
}

const parseIds = (text: string) => [...new Set(text.split('\n').map((id) => id.trim()).filter(Boolean))];

export function FlagEditor({ flag, onSaved, onReload }: Props) {
  const navigate = useNavigate();
  const [percentage, setPercentage] = useState(flag.rolloutPercentage);
  const [allowlistText, setAllowlistText] = useState(flag.allowlist.join('\n'));
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const allowlist = useMemo(() => parseIds(allowlistText), [allowlistText]);
  const draft = useMemo(
    () => ({ key: flag.key, enabled: flag.enabled, rolloutPercentage: percentage, allowlist }),
    [flag.key, flag.enabled, percentage, allowlist],
  );
  const changed = percentage !== flag.rolloutPercentage || allowlist.join('\n') !== flag.allowlist.join('\n');

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }
  const save = (changes: FlagChanges) => run(async () => onSaved(await api.updateFlag(flag.key, flag.version, changes)));
  const remove = () =>
    run(async () => {
      await api.deleteFlag(flag.key, flag.version);
      navigate('/');
    });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{flag.name}</h1>
          <p><code>{flag.key}</code> {flag.description}</p>
        </div>
        {flag.enabled ? (
          // Saves straight away: in an emergency there should be no second step.
          <button className="danger" disabled={busy} onClick={() => save({ enabled: false })}>Turn off for everyone</button>
        ) : (
          // Includes the rollout on screen, so an unsaved 10% can never go live as the saved 100%.
          <button disabled={busy} onClick={() => save({ enabled: true, rolloutPercentage: percentage, allowlist })}>
            Turn on at {percentage}%
          </button>
        )}
      </div>

      <ErrorNotice error={error} />
      {error instanceof RequestError && error.status === 409 && <button onClick={onReload}>Reload flag</button>}

      <div className="editor">
        <section>
          <div className="slider">
            <label htmlFor="rollout">Rollout</label>
            <output htmlFor="rollout">{percentage}%</output>
            <input id="rollout" type="range" min={0} max={100} disabled={busy} value={percentage} onChange={(e) => setPercentage(e.target.valueAsNumber)} />
          </div>
          <label>
            Always on for these users
            <textarea rows={4} disabled={busy} value={allowlistText} onChange={(e) => setAllowlistText(e.target.value)} />
            <small>One user ID per line. They get the feature at any percentage, unless the flag is off.</small>
          </label>
          <div className="actions">
            <button disabled={busy || !changed} onClick={() => save({ rolloutPercentage: percentage, allowlist })}>Save rollout</button>
            {confirmingDelete ? (
              <>
                <button className="danger" disabled={busy} onClick={remove}>Delete permanently</button>
                <button className="quiet" onClick={() => setConfirmingDelete(false)}>Keep flag</button>
              </>
            ) : (
              <button className="quiet" onClick={() => setConfirmingDelete(true)}>Delete flag</button>
            )}
          </div>
        </section>
        <Simulator saved={flag} draft={draft} />
      </div>
    </>
  );
}
