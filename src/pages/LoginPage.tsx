import { useState } from 'react';
import { Mail } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { BrandMark } from '../ui/Brand';
import { errorText } from '../model';

/** Passwordless sign-in: Supabase emails a one-time link. */
export function LoginPage({ supabase }: { supabase: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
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
            setState('sending');
            setError('');
            const { error } = await supabase.auth.signInWithOtp({
              email: email.trim(),
              options: { emailRedirectTo: window.location.origin },
            });
            if (error) {
              setError(errorText(error));
              setState('idle');
            } else setState('sent');
          }}
        >
          <h2 style={{ fontSize: 26, fontWeight: 500 }}>Sign in</h2>
          {state === 'sent' ? (
            <p className="banner" role="status">
              <Mail size={18} aria-hidden="true" /> Check {email} for a sign-in link. You can close this tab.
            </p>
          ) : (
            <>
              <p className="muted">We'll email you a link. No password needed.</p>
              <label className="field">
                Email
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {error && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}
              <button disabled={state === 'sending'}>
                {state === 'sending' ? 'Sending…' : 'Email me a link'}
              </button>
            </>
          )}
        </form>
      </main>
    </div>
  );
}
