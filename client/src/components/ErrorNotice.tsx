import { RequestError } from '../api/client';

/** Shows an API error, including which fields were rejected. */
export function ErrorNotice({ error }: { error: unknown }) {
  if (!error) return null;
  const fields = error instanceof RequestError ? error.fields : [];
  return (
    <div className="notice" role="alert">
      <p>{error instanceof Error ? error.message : 'Something went wrong'}</p>
      {fields.length > 0 && (
        <ul>
          {fields.map(({ field, message }) => <li key={`${field}-${message}`}><b>{field}</b>: {message}</li>)}
        </ul>
      )}
    </div>
  );
}
