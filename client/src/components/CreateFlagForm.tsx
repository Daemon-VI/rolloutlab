import { useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api/client';
import { ErrorNotice } from './ErrorNotice';

const toKey = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 64).replace(/^-|-$/g, '');

export function CreateFlagForm({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [customKey, setCustomKey] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  // Follows the name until the user types a key of their own.
  const key = customKey ?? toKey(name);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const flag = await api.createFlag({ key, name, description });
      navigate(`/flags/${flag.key}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <form className="create" onSubmit={submit}>
      <label>Name<input autoFocus required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <label>Key<input required maxLength={64} value={key} onChange={(e) => setCustomKey(e.target.value)} />
        <small>Your code uses this. It cannot be changed later.</small>
      </label>
      <label>Description<input maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <ErrorNotice error={error} />
      <div className="actions">
        <button disabled={busy}>{busy ? 'Creating…' : 'Create flag'}</button>
        <button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
