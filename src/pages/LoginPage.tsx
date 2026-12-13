import { useState } from 'react';
import { BrandMark } from '../ui/Brand';
import { errorText } from '../model';
import { api } from '../data/api';

/** Owner sign-in: the passphrase set as the VAATIKA_PASSWORD secret on the Worker. */
export function LoginPage({ onSignedIn }: { onSignedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="auth">
      <div className="auth-art">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <BrandMark />
          <span className="brand-name">Vaatika</span>
        </div>
        <h1>Every pot, every watering, every harvest, remembered.</h1>
        <p style={{ opacity: 0.7 }}>A ledger for your rooftop garden.</p>
      </div>
      <main className="auth-panel content">
        <form
          className="card"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              await api.login(password);
              onSignedIn();
            } catch (err) {
              setError(errorText(err));
              setBusy(false);
            }
          }}
        >
          <h2 style={{ fontSize: 26, fontWeight: 500 }}>Sign in</h2>
          <p className="muted">Enter your garden passphrase. This device stays signed in for 90 days.</p>
          <label className="field">
            Passphrase
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </main>
    </div>
  );
}
