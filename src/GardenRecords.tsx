import { useState } from 'react';
import { type Garden, type Observation, uid, today, errorText } from './model';
import { observe } from './garden-tools';
import { PlantAvatar } from './ui/PlantAvatar';
import { LengthField, useUnits } from './ui/LengthField';
import { formatLength } from './units';
import { Dialog } from './ui/Dialog';
import { useWide } from './ui/useMedia';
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
    [error, E] = useState(''),
    [saved, setSaved] = useState(0),
    [sheet, setSheet] = useState(false),
    [notice, setNotice] = useState('');
  const units = useUnits();
  const wide = useWide();
  const plantName = (id: string) => g.plants.find((p) => p.id === id)?.name;
  /** Pick a plant and what to record. Big screens fill the side panel; phones open a sheet. */
  const start = (id: string, k: Observation['kind']) => {
    P(id);
    K(k);
    E('');
    setNotice('');
    if (!wide) setSheet(true);
  };
  const submit = (inDialog: boolean) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget);
      const n = (k: string) => (String(f.get(k) || '').trim() ? Number(f.get(k)) : undefined);
      const plantId = String(f.get('plant') || '') || undefined;
      save(
        observe(g, {
          id: uid(),
          kind,
          plantId,
          date: String(f.get('date')),
          height: n('height'),
          canopy: n('canopy'),
          weight: n('weight'),
          count: n('count'),
          notes: String(f.get('notes') || ''),
        }),
      );
      setSaved((n) => n + 1);
      setNotice(`Saved ${kind.toLowerCase()} record${plantId ? ` for ${plantName(plantId)}` : ''}.`);
      E('');
      if (inDialog) setSheet(false);
    } catch (err) {
      E(errorText(err));
    }
  };
  const errorBox = error && (
    <p role="alert" className="alert">
      {error}
    </p>
  );
  const recordForm = (inDialog: boolean) => {
    const L = (text: string, input: React.ReactNode, wideField = false) => (
      <label className={inDialog ? 'field' + (wideField ? ' span-all' : '') : undefined}>
        {inDialog ? <span className="field-label">{text}</span> : <span>{text}</span>}
        {input}
      </label>
    );
    const notesLabel = kind === 'Pest' ? 'What you saw, where, how bad, and what you did' : 'Notes';
    const fields = (
      <>
        {L(
          'Plant',
          <select name="plant" required={kind !== 'Diary'} defaultValue={plant}>
            <option value="">{kind === 'Diary' ? 'Whole garden' : 'Select plant'}</option>
            {g.plants
              .filter((p) => !p.diedOn || p.id === plant)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.variety ? ` · ${p.variety}` : ''}
                </option>
              ))}
          </select>,
        )}
        {L('Date', <input name="date" type="date" defaultValue={today()} max={today()} required />)}
        {kind === 'Growth' && (
          <>
            <LengthField label="Height" base="cm" name="height" plainLabel={!inDialog} />
            <LengthField label="Canopy diameter" base="cm" name="canopy" plainLabel={!inDialog} />
          </>
        )}
        {kind === 'Harvest' && (
          <>
            {L('Weight (kg)', <input name="weight" type="number" min="0" step="any" inputMode="decimal" />)}
            {L('Fruit count', <input name="count" type="number" min="0" step="1" inputMode="numeric" />)}
          </>
        )}
        {L(notesLabel, <textarea name="notes" maxLength={2000} />, true)}
      </>
    );
    const key = kind + ':' + plant + ':' + saved;
    if (inDialog)
      return (
        <form key={key} onSubmit={submit(true)}>
          <div className="dialog-body">
            <div className="field-grid">{fields}</div>
            {errorBox}
          </div>
          <div className="dialog-foot">
            <button type="button" className="btn-quiet" onClick={() => setSheet(false)}>
              Cancel
            </button>
            <button>Save {kind.toLowerCase()}</button>
          </div>
        </form>
      );
    return (
      <form key={key} className="record-form" onSubmit={submit(false)}>
        <h3>
          Record {kind.toLowerCase()}
          {!journal && plant ? ` · ${plantName(plant)}` : ''}
        </h3>
        {fields}
        {errorBox}
        <button>Save record</button>
        {notice && (
          <p className="muted" role="status">
            {notice}
          </p>
        )}
      </form>
    );
  };
  const len = (cm: number) => formatLength(cm, 'cm', units);
  const records = (g.observations || [])
    .filter((o) => o.kind === kind && (!plant || o.plantId === plant))
    .sort((a, b) => a.date.localeCompare(b.date));
  const points = records.filter((o) => o.height != null);
  const max = Math.max(1, ...points.map((o) => o.height!));
  const photos = g.plants.find((p) => p.id === plant)?.photos || [];
  return (
    <section>
      {!journal && (
        <div className={wide ? 'records-layout' : undefined}>
          <div>
            <h3>Your onboarded plants</h3>
            {!g.plants.some((p) => !p.diedOn) && (
              <p className="muted list-empty">
                <strong>No plants to track yet</strong>
                Add a plant on the Plants page, then record its height and harvests here.
              </p>
            )}
            <div className="record-plants">
              {g.plants
                .filter((p) => !p.diedOn)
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
                        {latest?.height != null ? len(latest.height) + ' tall' : 'Height not measured yet'} ·{' '}
                        {harvest.length
                          ? harvest.reduce((s, o) => s + (o.weight || 0), 0).toFixed(2) + ' kg harvested'
                          : 'Nothing harvested yet'}
                      </p>
                      <div className="row-buttons">
                        <button className="btn-sm" onClick={() => start(p.id, 'Growth')}>
                          Record growth
                        </button>
                        <button className="btn-sm" onClick={() => start(p.id, 'Harvest')}>
                          Record harvest
                        </button>
                      </div>
                    </article>
                  );
                })}
            </div>
          </div>
          {wide && <aside className="records-panel">{recordForm(false)}</aside>}
        </div>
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
        {!journal && !wide && (
          <button className="toolbar-action" onClick={() => start(plant, kind)}>
            Record {kind.toLowerCase()}
          </button>
        )}
      </div>
      {journal && recordForm(false)}
      {!journal && !wide && notice && (
        <p className="banner" role="status">
          {notice}
        </p>
      )}
      {kind === 'Growth' && plant && (
        <article>
          <h3>Height history</h3>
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
                    {len(o.height!)}
                  </text>
                </g>
              ))}
            </svg>
          ) : (
            <p className="muted">
              No height measured for this plant yet. Use Record growth to add the first one.
            </p>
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
      {!records.length && (
        <p className="muted list-empty">
          <strong>
            No {{ Growth: 'growth', Harvest: 'harvest', Pest: 'pest', Diary: 'diary' }[kind]} records
            {plant ? ` for ${g.plants.find((p) => p.id === plant)?.name}` : ''} yet
          </strong>
          {kind === 'Growth'
            ? 'Measure the height now and then and save it with Record growth.'
            : kind === 'Harvest'
              ? 'When you pick something, save its weight or count with Record harvest.'
              : kind === 'Pest'
                ? 'Note any pest or disease you spot with the form above.'
                : 'Write a note about the garden with the form above.'}
        </p>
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
              {o.height != null ? 'Height ' + len(o.height) + ' · ' : ''}
              {o.canopy != null ? 'Canopy ' + len(o.canopy) + ' · ' : ''}
              {o.weight != null ? o.weight + ' kg · ' : ''}
              {o.count != null ? o.count + ' fruits · ' : ''}
              {o.notes}
            </p>
          </article>
        ))}
      {!journal && !wide && (
        <Dialog
          open={sheet}
          title={`Record ${kind.toLowerCase()}${plant ? ` · ${plantName(plant)}` : ''}`}
          onClose={() => setSheet(false)}
        >
          {sheet && recordForm(true)}
        </Dialog>
      )}
    </section>
  );
}
