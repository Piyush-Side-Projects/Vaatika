import { useEffect, useMemo, useState } from 'react';
import { CloudRain, MapPin, Plus, RefreshCw, Sun } from 'lucide-react';
import { careBatches, today, type Garden, type GardenSettings } from '../model';
import { tasks } from '../care-engine';
import { advise, describe, fetchForecast, type Forecast } from '../weather';
import { ActivityIcon, activityLabel } from '../ui/icons';
import { longDate, money, relativeDay, weekday } from '../ui/format';
import type { CareRequest } from './CareDialog';
import { PlaceSearch } from './SettingsPage';

export function TodayPage({
  garden: g,
  settings,
  saveSettings,
  save,
  logCare,
  go,
}: {
  garden: Garden;
  settings: GardenSettings;
  saveSettings: (s: GardenSettings) => void;
  save: (g: Garden) => void;
  logCare: (r: CareRequest) => void;
  go: (path: string) => void;
}) {
  const date = today();
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [weatherError, setWeatherError] = useState('');
  const [reload, setReload] = useState(0);
  const { latitude: lat, longitude: lon } = settings;

  useEffect(() => {
    if (lat == null || lon == null) return;
    const ctrl = new AbortController();
    setWeatherError('');
    fetchForecast(lat, lon, ctrl.signal)
      .then(setForecast)
      .catch(
        (e) =>
          !ctrl.signal.aborted &&
          setWeatherError(navigator.onLine ? String(e.message || e) : 'You are offline.'),
      );
    return () => ctrl.abort();
  }, [lat, lon, reload]);

  const due = useMemo(() => tasks(g, date, 3), [g, date]);
  const advice = forecast ? advise(forecast, g, date) : [];
  const month = date.slice(0, 7);
  const live = g.plants.filter((p) => !p.diedOn);
  const recent = careBatches(g)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Suprabhat' : hour < 17 ? 'Namaste' : 'Shubh sandhya';
  const t0 = forecast?.days.find((d) => d.date === date) || forecast?.days[0];
  const tone = t0 && (t0.rainMm >= 2 || t0.code >= 51) ? 'is-rain' : t0 && t0.tMax < 24 ? 'is-cool' : '';

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {longDate(date)} · {settings.name}
          </p>
          <h1 className="page-title">
            {greeting}. <em>Here's your garden today.</em>
          </h1>
        </div>
        <button
          className="btn"
          onClick={() => logCare({ plantIds: [], activity: 'Water' })}
          disabled={!live.length}
        >
          <Plus aria-hidden="true" /> Log care
        </button>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-label">Plants</span>
          <span className="stat-value">{live.length}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Care logged this month</span>
          <span className="stat-value">{g.care.filter((c) => c.date.startsWith(month)).length}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Spent this month</span>
          <span className="stat-value">
            {money(g.expenses.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0))}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Running low</span>
          <span className="stat-value">
            {g.products.filter((p) => !p.retiredOn && p.lowStock && p.quantity <= p.lowStock).length}
          </span>
        </div>
      </div>

      <div className="today-grid">
        <div className="stack">
          {lat == null || lon == null ? (
            <section className="card">
              <div className="card-head">
                <h3>
                  <MapPin size={18} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />
                  Where is your garden?
                </h3>
              </div>
              <p className="muted" style={{ marginBottom: 12 }}>
                Set your city to get a 4-day forecast and advice on watering, spraying and heat protection.
              </p>
              <PlaceSearch
                onPick={(p) =>
                  saveSettings({
                    ...settings,
                    placeName: [p.name, p.region].filter(Boolean).join(', '),
                    latitude: p.latitude,
                    longitude: p.longitude,
                  })
                }
              />
            </section>
          ) : (
            <section className={`card weather ${tone}`} aria-label="Weather">
              <svg className="weather-arc" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2" />
                <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="2" />
                <circle cx="50" cy="50" r="14" fill="currentColor" />
              </svg>
              <p className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <MapPin size={14} aria-hidden="true" /> {settings.placeName}
              </p>
              {forecast && t0 ? (
                <>
                  <div className="weather-now" style={{ marginTop: 8 }}>
                    <span className="weather-temp">{Math.round(forecast.current.temp)}°</span>
                    <div>
                      <strong style={{ fontSize: 18 }}>{describe(forecast.current.code)}</strong>
                      <p className="muted">
                        {Math.round(t0.tMin)}–{Math.round(t0.tMax)}°C · humidity{' '}
                        {Math.round(forecast.current.humidity)}% · wind {Math.round(forecast.current.windKmh)}{' '}
                        km/h
                      </p>
                    </div>
                  </div>
                  <div className="weather-days">
                    {forecast.days.map((d) => (
                      <div className="weather-day" key={d.date}>
                        <strong>{d.date === date ? 'Today' : weekday(d.date)}</strong>
                        {d.rainMm >= 1 ? (
                          <CloudRain size={16} aria-hidden="true" />
                        ) : (
                          <Sun size={16} aria-hidden="true" />
                        )}{' '}
                        {Math.round(d.tMax)}° / {Math.round(d.tMin)}°
                        <div>
                          {d.rainMm >= 0.5 ? `${d.rainMm.toFixed(1)} mm rain` : `${d.rainChance}% rain`}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : weatherError ? (
                <p style={{ marginTop: 10 }}>
                  Couldn't load the forecast: {weatherError}{' '}
                  <button className="btn-quiet btn-sm" onClick={() => setReload((n) => n + 1)}>
                    <RefreshCw size={14} aria-hidden="true" /> Retry
                  </button>
                </p>
              ) : (
                <p style={{ marginTop: 10 }}>Loading forecast…</p>
              )}
            </section>
          )}

          {advice.length > 0 && (
            <section className="card" aria-label="Weather advice">
              <div className="card-head">
                <h3>What the weather means for your plants</h3>
              </div>
              {advice.map((a) => (
                <div className="advice" key={a.id} data-tone={a.tone}>
                  <span className="dot" aria-hidden="true" />
                  <div>
                    <h4>{a.title}</h4>
                    <p>{a.detail}</p>
                  </div>
                </div>
              ))}
            </section>
          )}
        </div>

        <div className="stack">
          <section className="card" aria-label="Care due">
            <div className="card-head">
              <h3>Care due</h3>
              <button className="btn-ghost btn-sm" onClick={() => go('care')}>
                Care plan
              </button>
            </div>
            {due.length ? (
              due.map((t) => {
                const plant = g.plants.find((p) => p.id === t.plantId);
                return (
                  <div className="task" key={t.id}>
                    <ActivityIcon activity={t.activity} />
                    <div className="task-body">
                      <strong>
                        {t.activity} {plant?.name}
                      </strong>
                      <span>
                        {t.status === 'overdue'
                          ? `Overdue, was due ${relativeDay(t.due)}`
                          : `Due ${relativeDay(t.due)}`}
                        {t.productId ? ` · ${g.products.find((p) => p.id === t.productId)?.name}` : ''}
                      </span>
                    </div>
                    {t.due <= date && (
                      <>
                        <button
                          className="btn-ghost btn-sm"
                          onClick={() => save({ ...g, careSkips: [...(g.careSkips || []), t.id] })}
                        >
                          Skip
                        </button>
                        <button
                          className="btn-sm"
                          onClick={() =>
                            logCare({ plantIds: [t.plantId], activity: t.activity, productId: t.productId })
                          }
                        >
                          Done
                        </button>
                      </>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="muted">
                {g.careRules?.length
                  ? 'Nothing due in the next 3 days.'
                  : 'No reminders yet. Add a plant or set up reminders in the care plan.'}
              </p>
            )}
          </section>

          <section className="card" aria-label="Recent care">
            <div className="card-head">
              <h3>Recently</h3>
              <button className="btn-ghost btn-sm" onClick={() => go('journal')}>
                Journal
              </button>
            </div>
            {recent.length ? (
              recent.map((c) => (
                <div className="task" key={c.key}>
                  <ActivityIcon activity={c.activity} />
                  <div className="task-body">
                    <strong>
                      {activityLabel[c.activity] || c.activity}{' '}
                      {c.plantIds.length > 1
                        ? `${c.plantIds.length} plants`
                        : g.plants.find((p) => p.id === c.plantIds[0])?.name}
                    </strong>
                    <span>{relativeDay(c.date)}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">Your care journal is empty. Log what you do and it shows up here.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
