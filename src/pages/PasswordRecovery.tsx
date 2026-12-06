import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PublicNewsLayout from '@/components/PublicNewsLayout';
import { api } from '@/lib/api';

export default function PasswordRecovery({ reset = false }: { reset?: boolean }) {
  const [params] = useSearchParams();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const token = params.get('token');
  const title = reset ? 'Reset your password' : 'Request a password reset';
  return <PublicNewsLayout title={title}>
    <div className="news-page-heading"><h1>{title}</h1></div>
    {reset && !token ? <p className="news-message">This reset link is incomplete. <Link to="/forgot-password">Request a new link</Link></p> : <>
      {message ? <p className="news-message" role="status">{message} {reset && <Link to="/login">Sign in</Link>}</p> :
        <form className="news-ask-form" onSubmit={async event => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('value');
          setBusy(true);
          setError('');
          try {
            const path = reset ? '/auth/reset-password' : '/auth/forgot-password';
            const response = await api.post<{ message: string }>(path, reset ? { token, password: value } : { email: value });
            setMessage(response.message);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'The request failed.');
          } finally {
            setBusy(false);
          }
        }}>
          <label className="grid gap-2">{reset ? 'New password' : 'Email address'}
            <input className="rounded border bg-background px-3 py-2" name="value" required type={reset ? 'password' : 'email'}
              minLength={reset ? 8 : undefined} autoComplete={reset ? 'new-password' : 'email'} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? 'Submitting…' : reset ? 'Set new password' : 'Send reset link'}</button>
        </form>}
    </>}
  </PublicNewsLayout>;
}
