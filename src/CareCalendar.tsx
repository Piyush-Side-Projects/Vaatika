import { useState } from 'react';
import { type Garden, uid, today, errorText } from './model';
import { tasks, validateRule } from './care-engine';
import { plantGuidance } from './guidance';
import { PlantAvatar } from './ui/PlantAvatar';
export function CareCalendar({
  garden: g,
  save,
  prepare,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  prepare: (ids: string[], activity: string, product?: string) => void;
}) {
  const [range, R] = useState(7),
    [error, E] = useState(''),
    [filter, F] = useState('');
  const date = today();
  const list = tasks(g, date, range).filter((t) => !filter || t.plantId === filter);
  const done = g.care.filter(
    (c) =>
      c.date >= new Date(Date.parse(date) - range * 86400000).toISOString().slice(0, 10) &&
      c.date <= date &&
      (!filter || c.plantId === filter),
  );
  return (
    <section>
      <div className="plant-toolbar">
        {[0, 7, 30].map((n) => (
          <button key={n} aria-pressed={range === n} onClick={() => R(n)}>
            {n === 0 ? 'Today' : n === 7 ? 'Week' : 'Month'}
          </button>
        ))}
        <select value={filter} onChange={(e) => F(e.target.value)}>
          <option value="">All plants</option>
          {g.plants
            .filter((p) => !p.diedOn)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
      </div>
      <p>
        Review reminders, not automatic treatment instructions. Seasonal guidance assumes a broad Indian
        climate; inspect actual conditions.
      </p>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const f = new FormData(e.currentTarget);
            const rule = {
              id: uid(),
              plantId: String(f.get('plant')),
              activity: String(f.get('activity')),
              intervalDays: Number(f.get('interval')),
              startOn: String(f.get('start')),
              productId: String(f.get('product') || '') || undefined,
            };
            validateRule(g, rule);
            if (
              (g.careRules || []).some(
                (r) =>
                  r.plantId === rule.plantId &&
                  r.activity === rule.activity &&
                  r.productId === rule.productId,
              )
            )
              throw Error('Matching rule already exists');
            save({ ...g, careRules: [...(g.careRules || []), rule] });
            E('');
            e.currentTarget.reset();
          } catch (err) {
            E(errorText(err));
          }
        }}
      >
        <h3>Create recurring review</h3>
        <label>
          Plant
          <select name="plant" required>
            <option value="">Select plant</option>
            {g.plants
              .filter((p) => !p.diedOn)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.variety ? ` · ${p.variety}` : ''} ({g.zones.find((z) => z.id === p.zoneId)?.name})
                </option>
              ))}
          </select>
        </label>
        <label>
          Activity
          <select name="activity">
            {['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          Product
          <select name="product">
            <option value="">No product</option>
            {g.products
              .filter((p) => !p.retiredOn)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Review interval (days)
          <input name="interval" type="number" min="1" max="365" required />
        </label>
        <label>
          First review
          <input name="start" type="date" defaultValue={date} required />
        </label>
        <button>Add reminder</button>
      </form>
      <h3>Scheduled reviews</h3>
      {!list.length && (
        <p className="muted list-empty">
          <strong>
            Nothing due {range === 0 ? 'today' : range === 7 ? 'in the next 7 days' : 'in the next 30 days'}
          </strong>
          {(g.careRules || []).length
            ? 'Your reminders are all done or not due yet.'
            : 'You have no reminders yet. Add one with the form above, for example water every 2 days.'}
        </p>
      )}
      {list.map((t) => (
        <article key={t.id}>
          <h3>
            {g.plants.find((p) => p.id === t.plantId)?.name} · {t.activity}
          </h3>
          <p>
            {t.due} · {t.status} · {g.products.find((p) => p.id === t.productId)?.name}
          </p>
          <p>{t.reason}</p>
          <div className="row-buttons">
            <button className="btn-sm" onClick={() => prepare([t.plantId], t.activity, t.productId)}>
              Prepare care record
            </button>
            <button
              className="btn-sm btn-quiet"
              onClick={() => save({ ...g, careSkips: [...(g.careSkips || []), t.id] })}
            >
              Skip review
            </button>
          </div>
        </article>
      ))}
      <h3>Daily inspection guidance</h3>
      <p className="muted guidance-intro">
        Built for each plant from its kind, age and stage, this month&apos;s season, its own care log and any
        pest notes. Things to act on come first.
      </p>
      <div className="guidance-list">
        {g.plants
          .filter((p) => !p.diedOn && (!filter || p.id === filter))
          .map((p) => {
            const { basis, tips } = plantGuidance(g, p, date);
            const top = tips.slice(0, 4);
            const more = tips.slice(4);
            const item = (t: (typeof tips)[number], i: number) => (
              <li key={i} data-level={t.level}>
                <span className="sr-only">
                  {t.level === 'act' ? 'Do today: ' : t.level === 'check' ? 'Check: ' : ''}
                </span>
                {t.text}
              </li>
            );
            return (
              <article key={p.id} className="guidance-card">
                <div className="record-head">
                  <PlantAvatar plant={p} />
                  <div>
                    <h4>{p.name}</h4>
                    <small>{basis.join(' · ')}</small>
                  </div>
                </div>
                <ul className="guidance-tips">{top.map(item)}</ul>
                {more.length > 0 && (
                  <details className="guidance-more">
                    <summary>{more.length} more</summary>
                    <ul className="guidance-tips">{more.map(item)}</ul>
                  </details>
                )}
              </article>
            );
          })}
      </div>
      <h3>Configured rules</h3>
      {!(g.careRules || []).length && <p className="muted">No reminders set up yet.</p>}
      {(g.careRules || []).map((r) => (
        <article key={r.id} className="rule-row">
          <span>
            {g.plants.find((p) => p.id === r.plantId)?.name} · {r.activity} · every {r.intervalDays} days
          </span>
          <button
            className="btn-sm btn-quiet"
            onClick={() => save({ ...g, careRules: g.careRules?.filter((a) => a.id !== r.id) })}
          >
            Remove rule
          </button>
        </article>
      ))}
      <h3>Completed care</h3>
      {!done.length && (
        <p className="muted">
          No care logged {range === 0 ? 'today' : `in the last ${range} days`}
          {filter ? ` for ${g.plants.find((p) => p.id === filter)?.name}` : ''}.
        </p>
      )}
      {done
        .slice()
        .reverse()
        .map((c) => (
          <article key={c.id}>
            {c.date} · {g.plants.find((p) => p.id === c.plantId)?.name} · {c.activity}
          </article>
        ))}
    </section>
  );
}
