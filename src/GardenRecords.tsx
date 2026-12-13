import { useState } from 'react';
import { type Garden, type Observation, uid, today, errorText } from './model';
import { observe } from './garden-tools';
import { PlantAvatar } from './ui/PlantAvatar';
export function GardenRecords({
  garden: g,
  save,
  journal = false,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  journal?: boolean;
}) {
  const [kind, K] = useState<Observation['kind']>(journal ? 'Diary' : 'Growth'),
    [plant, P] = useState(''),
    [error, E] = useState('');
  const records = (g.observations || [])
    .filter((o) => o.kind === kind && (!plant || o.plantId === plant))
    .sort((a, b) => a.date.localeCompare(b.date));
  const points = records.filter((o) => o.height != null);
  const max = Math.max(1, ...points.map((o) => o.height!));
  const photos = g.plants.find((p) => p.id === plant)?.photos || [];
  return (
    <section>
      {!journal && (
        <>
          <h3>Your onboarded plants</h3>
          {!g.plants.some((p) => !p.archived) && (
            <p>Add plants in My Plants to begin tracking growth and harvest.</p>
          )}
          <div className="record-plants">
            {g.plants
              .filter((p) => !p.archived)
              .map((p) => {
                const history = (g.observations || []).filter((o) => o.plantId === p.id);
                const latest = history
                  .filter((o) => o.kind === 'Growth')
                  .sort((a, b) => b.date.localeCompare(a.date))[0];
                const harvest = history.filter((o) => o.kind === 'Harvest');
                return (
                  <article key={p.id} className={plant === p.id ? 'selected-plant' : ''}>
                    <div className="record-head">
                      <PlantAvatar plant={p} />
                      <div>
                        <button
                          className="plant-choice"
                          aria-pressed={plant === p.id}
                          onClick={() => P(p.id)}
                        >
                          {p.name}
                        </button>
                        <small>
                          {p.species} · {g.zones.find((z) => z.id === p.zoneId)?.name || 'No zone'}
                        </small>
                      </div>
                    </div>
                    <p>
                      {latest?.height != null ? latest.height + ' cm' : 'No height recorded'} ·{' '}
                      {harvest.length
                        ? harvest.reduce((s, o) => s + (o.weight || 0), 0).toFixed(2) + ' kg harvested'
                        : 'No harvest recorded'}
                    </p>
                    <div className="plant-toolbar">
                      <button
                        onClick={() => {
                          P(p.id);
                          K('Growth');
                        }}
                      >
                        Record growth
                      </button>
                      <button
                        onClick={() => {
                          P(p.id);
                          K('Harvest');
                        }}
                      >
                        Record harvest
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        </>
      )}
      <div className="plant-toolbar">
        {(journal ? ['Diary', 'Pest'] : ['Growth', 'Harvest']).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => K(k as Observation['kind'])}>
            {k}
          </button>
        ))}
        <select aria-label="Filter plant" value={plant} onChange={(e) => P(e.target.value)}>
          <option value="">All plants</option>
          {g.plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <form
        key={kind + ':' + plant}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const f = new FormData(e.currentTarget);
            const n = (k: string) => (String(f.get(k) || '').trim() ? Number(f.get(k)) : undefined);
            save(
              observe(g, {
                id: uid(),
                kind,
                plantId: String(f.get('plant') || '') || undefined,
                date: String(f.get('date')),
                height: n('height'),
                canopy: n('canopy'),
                weight: n('weight'),
                count: n('count'),
                notes: String(f.get('notes') || ''),
              }),
            );
            e.currentTarget.reset();
            E('');
          } catch (err) {
            E(errorText(err));
          }
        }}
      >
        <h3>Record {kind.toLowerCase()}</h3>
        <select name="plant" aria-label="Plant" required={kind !== 'Diary'} defaultValue={plant}>
          <option value="">Select plant / general diary</option>
          {g.plants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <input name="date" type="date" defaultValue={today()} max={today()} required />
        {kind === 'Growth' && (
          <>
            <label>
              Height (cm)
              <input name="height" type="number" min="0" step="any" />
            </label>
            <label>
              Canopy diameter (cm)
              <input name="canopy" type="number" min="0" step="any" />
            </label>
          </>
        )}
        {kind === 'Harvest' && (
          <>
            <label>
              Weight (kg)
              <input name="weight" type="number" min="0" step="any" />
            </label>
            <label>
              Fruit count
              <input name="count" type="number" min="0" step="1" />
            </label>
          </>
        )}
        <textarea
          name="notes"
          aria-label={
            kind === 'Pest' ? 'Observed symptoms, affected area, severity and action taken' : 'Notes'
          }
          placeholder={
            kind === 'Pest' ? 'Observed symptoms, affected area, severity and action taken' : 'Notes'
          }
        />
        <button>Save record</button>
      </form>
      {kind === 'Growth' && plant && (
        <article>
          <h3>Height history (cm)</h3>
          {points.length ? (
            <svg
              viewBox="0 0 320 150"
              width="100%"
              role="img"
              aria-label="Height measurements in chronological order"
            >
              <path d="M35 10 V125 H310" fill="none" stroke="currentColor" />
              <polyline
                fill="none"
                stroke="#47835c"
                strokeWidth="2"
                points={points
                  .map((o, i) =>
                    [40 + (i * 260) / Math.max(1, points.length - 1), 120 - (o.height! / max) * 100].join(
                      ',',
                    ),
                  )
                  .join(' ')}
              />
              {points.map((o, i) => (
                <g key={o.id}>
                  <circle
                    cx={40 + (i * 260) / Math.max(1, points.length - 1)}
                    cy={120 - (o.height! / max) * 100}
                    r="3"
                    fill="#47835c"
                  />
                  <text
                    x={40 + (i * 260) / Math.max(1, points.length - 1)}
                    y={110 - (o.height! / max) * 100}
                    fontSize="10"
                    fill="currentColor"
                    textAnchor="middle"
                  >
                    {o.height}
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p>No height records.</p>
          )}
          <small>Measurements shown in sequence, not proportional time intervals.</small>
          <h3>First and latest photos</h3>
          <div className="plant-photos">
            {(photos.length > 1 ? [photos[0], photos[photos.length - 1]] : photos).map((p, i) => (
              <figure key={i}>
                <img src={p.url} alt="Plant growth comparison" />
                <figcaption>{p.date}</figcaption>
              </figure>
            ))}
          </div>
        </article>
      )}
      {kind === 'Harvest' && (
        <article>
          <h3>Recorded harvest totals</h3>
          <p>
            {records.reduce((s, o) => s + (o.weight || 0), 0).toFixed(2)} kg ·{' '}
            {records.reduce((s, o) => s + (o.count || 0), 0)} fruits
          </p>
          {Object.entries(
            records.reduce<Record<string, number>>((a, o) => {
              const k = o.date.slice(0, 7);
              a[k] = (a[k] || 0) + (o.weight || 0);
              return a;
            }, {}),
          ).map(([m, w]) => (
            <p key={m}>
              {m}: {w.toFixed(2)} kg
            </p>
          ))}
        </article>
      )}
      {records
        .slice()
        .reverse()
        .map((o) => (
          <article key={o.id}>
            <h4>
              {o.date} · {g.plants.find((p) => p.id === o.plantId)?.name || 'Garden'}
            </h4>
            <p>
              {o.height != null ? 'Height ' + o.height + ' cm · ' : ''}
              {o.canopy != null ? 'Canopy ' + o.canopy + ' cm · ' : ''}
              {o.weight != null ? o.weight + ' kg · ' : ''}
              {o.count != null ? o.count + ' fruits · ' : ''}
              {o.notes}
            </p>
          </article>
        ))}
    </section>
  );
}
