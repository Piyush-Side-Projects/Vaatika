import { useState } from 'react';
import { Download, LogOut, MapPin, Search, Upload } from 'lucide-react';
import { errorText, type Garden, type GardenSettings } from '../model';
import { searchPlaces, type Place } from '../weather';
import { parseGarden, type GardenStore } from '../data/store';

export type Theme = 'light' | 'dark' | 'system';

export function PlaceSearch({ onPick }: { onPick: (p: Place) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState('');
  return (
    <div className="stack" style={{ gap: 8 }}>
      <form
        className="toolbar"
        style={{ margin: 0, padding: 0, border: 0, boxShadow: 'none', background: 'none', display: 'flex' }}
        onSubmit={async (e) => {
          e.preventDefault();
          setStatus('Searching…');
          try {
            const r = await searchPlaces(q);
            setResults(r);
            setStatus(r.length ? '' : 'No places found. Try the nearest city.');
          } catch (err) {
            setStatus(errorText(err));
          }
        }}
      >
        <input
          aria-label="City or locality"
          placeholder="City, e.g. Jaipur"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          required
          minLength={2}
        />
        <button className="btn-quiet">
          <Search size={16} aria-hidden="true" /> Find
        </button>
      </form>
      {status && (
        <p className="muted" aria-live="polite">
          {status}
        </p>
      )}
      {results.map((r) => (
        <button
          key={`${r.latitude},${r.longitude}`}
          className="btn-quiet"
          style={{ justifyContent: 'flex-start' }}
          onClick={() => {
            onPick(r);
            setResults([]);
            setQ('');
          }}
        >
          <MapPin size={15} aria-hidden="true" /> {r.name}
          <span className="muted" style={{ fontWeight: 400 }}>
            {r.region}
          </span>
        </button>
      ))}
    </div>
  );
}

export function SettingsPage({
  garden: g,
  settings,
  saveSettings,
  save,
  theme,
  setTheme,
  store,
  signOut,
}: {
  garden: Garden;
  settings: GardenSettings;
  saveSettings: (s: GardenSettings) => void;
  save: (g: Garden) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  store: GardenStore;
  signOut?: () => void;
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const localCopy = store.mode === 'cloud' ? localStorage.getItem('vaatika') : null;

  const exportBackup = () => {
    const data = { app: 'vaatika', version: 2, exportedAt: new Date().toISOString(), settings, garden: g };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaatika-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const importGarden = (incoming: Garden, label: string) => {
    if (
      g.plants.length &&
      !window.confirm(
        `Replace the ${g.plants.length} plants and all records currently here with ${label}? Export a backup first if unsure.`,
      )
    )
      return;
    save(incoming);
    setMessage(`Imported ${incoming.plants.length} plants from ${label}.`);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Preferences</p>
          <h1 className="page-title">Settings</h1>
        </div>
      </div>
      <div className="content-narrow stack" style={{ maxWidth: 720 }}>
        {message && (
          <p className="banner" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(new FormData(e.currentTarget).get('name') || '').trim();
            if (!name) return setError('Enter a garden name');
            saveSettings({ ...settings, name });
            setMessage('Saved.');
          }}
        >
          <h3>Garden</h3>
          <label className="field">
            Garden name
            <input name="name" defaultValue={settings.name} required maxLength={80} />
          </label>
          <div className="field">
            Location for weather
            <small>{settings.placeName ? `Currently ${settings.placeName}` : 'Not set'}</small>
          </div>
          <div>
            <button className="btn-quiet btn-sm" type="submit">
              Save name
            </button>
          </div>
        </form>
        <article>
          <h3 style={{ marginBottom: 10 }}>Change location</h3>
          <PlaceSearch
            onPick={(p) => {
              saveSettings({
                ...settings,
                placeName: [p.name, p.region].filter(Boolean).join(', '),
                latitude: p.latitude,
                longitude: p.longitude,
              });
              setMessage(`Weather now follows ${p.name}.`);
            }}
          />
        </article>
        <article>
          <h3 style={{ marginBottom: 10 }}>Appearance</h3>
          <div className="toolbar" role="group" aria-label="Theme">
            {(['light', 'dark', 'system'] as const).map((t) => (
              <button key={t} aria-pressed={theme === t} onClick={() => setTheme(t)}>
                {t[0].toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </article>
        <article>
          <h3 style={{ marginBottom: 6 }}>Units</h3>
          <p style={{ marginBottom: 12 }}>
            For plant height, pot size and the size of your spots. Switching only changes how lengths are
            shown and entered; nothing you saved changes.
          </p>
          <div className="toolbar" role="group" aria-label="Length units">
            {(
              [
                ['metric', 'Metric (cm, m)'],
                ['imperial', 'Feet and inches'],
              ] as const
            ).map(([u, label]) => (
              <button
                key={u}
                aria-pressed={(settings.units ?? 'metric') === u}
                onClick={() => {
                  saveSettings({ ...settings, units: u });
                  setMessage(
                    u === 'metric' ? 'Lengths now show in cm and m.' : 'Lengths now show in feet and inches.',
                  );
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 10 }}>
            Pot volume stays in litres and harvests in kg. Currency: INR. Dates follow India Standard Time.
          </p>
        </article>
        <article>
          <h3 style={{ marginBottom: 6 }}>Backup</h3>
          <p style={{ marginBottom: 12 }}>
            Download everything as a JSON file you can keep, restore later, or paste into an assistant for
            analysis.
          </p>
          <div className="toolbar">
            <button onClick={exportBackup}>
              <Download size={16} aria-hidden="true" /> Export backup
            </button>
            <label className="btn btn-quiet" style={{ cursor: 'pointer' }}>
              <Upload size={16} aria-hidden="true" /> Restore from file
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const json = JSON.parse(await file.text());
                    importGarden(parseGarden(json.garden ?? json), file.name);
                    setError('');
                  } catch (err) {
                    setError(`Could not read that backup: ${errorText(err)}`);
                  }
                }}
              />
            </label>
          </div>
          {localCopy && (
            <p style={{ marginTop: 12 }}>
              This browser still has data from before you signed in.{' '}
              <button
                className="btn-quiet btn-sm"
                onClick={() => {
                  try {
                    importGarden(parseGarden(JSON.parse(localCopy)), 'this browser');
                  } catch (err) {
                    setError(errorText(err));
                  }
                }}
              >
                Move it to the cloud
              </button>
            </p>
          )}
        </article>
        <article>
          <h3 style={{ marginBottom: 6 }}>Account</h3>
          {store.mode === 'cloud' ? (
            <>
              <p style={{ marginBottom: 12 }}>
                Signed in. Your ledger syncs to your Cloudflare database and works on any device, and offline
                on this one.
              </p>
              <button className="btn-quiet" onClick={signOut}>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </button>
            </>
          ) : (
            <p>
              Cloud sync is not configured, so data stays in this browser only. Export backups regularly. See
              the README for turning on sync with Cloudflare D1.
            </p>
          )}
        </article>
      </div>
    </>
  );
}
