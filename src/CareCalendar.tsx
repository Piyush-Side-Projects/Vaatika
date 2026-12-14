import { useState } from 'react';
import { Plus } from 'lucide-react';
import { type Garden, uid, today, errorText } from './model';
import { tasks, addRules } from './care-engine';
import { Dialog } from './ui/Dialog';
import { PlantPicker } from './ui/PlantPicker';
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
    [filter, F] = useState(''),
    [creating, setCreating] = useState(false),
    [notice, setNotice] = useState('');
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
      <div className="rule-create">
        <div>
          <h3>Recurring reviews</h3>
          <p className="muted">Set a reminder for one plant, several, or all of them at once.</p>
        </div>
        <button type="button" onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" /> Create recurring review
        </button>
      </div>
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <Dialog open={creating} title="Create recurring review" onClose={() => setCreating(false)}>
        {creating && (
          <RuleForm
            garden={g}
            onCancel={() => setCreating(false)}
            onSave={(next, msg) => {
              save(next);
              setNotice(msg);
              setCreating(false);
            }}
          />
        )}
      </Dialog>
      <h3>Scheduled reviews</h3>
      {!list.length && (
        <p className="muted list-empty">
          <strong>
            Nothing due {range === 0 ? 'today' : range === 7 ? 'in the next 7 days' : 'in the next 30 days'}
          </strong>
          {(g.careRules || []).length
            ? 'Your reminders are all done or not due yet.'
            : 'You have no reminders yet. Use Create recurring review above, for example water every 2 days.'}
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

const ACTIVITIES = ['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'];

function RuleForm({
  garden: g,
  onCancel,
  onSave,
}: {
  garden: Garden;
  onCancel: () => void;
  onSave: (g: Garden, notice: string) => void;
}) {
  const live = g.plants.filter((p) => !p.diedOn);
  const [ids, setIds] = useState<string[]>([]);
  const [activity, setActivity] = useState('Water');
  const [error, setError] = useState('');
  const showProduct = activity === 'Fertilize' || activity === 'Spray' || activity === 'Repot';
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const interval = Number(f.get('interval'));
          if (!Number.isInteger(interval) || interval < 1 || interval > 365)
            throw Error('Enter a review interval between 1 and 365 days');
          const productId = (showProduct && String(f.get('product') || '')) || undefined;
          if (activity === 'Fertilize' && !productId) throw Error('Choose the fertilizer to review');
          const { garden, added, skipped } = addRules(
            g,
            ids,
            { activity, intervalDays: interval, startOn: String(f.get('start')), productId },
            uid,
          );
          const plants = `${added} plant${added === 1 ? '' : 's'}`;
          onSave(
            garden,
            `Added ${activity.toLowerCase()} reminder every ${interval} day${interval === 1 ? '' : 's'} for ${plants}` +
              (skipped ? `. ${skipped} already had it, so they were left as they were.` : '.'),
          );
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <div className="dialog-body">
        <PlantPicker garden={g} plants={live} value={ids} onChange={setIds} />
        <div className="rule-fields">
          <label>
            Activity
            <select name="activity" value={activity} onChange={(e) => setActivity(e.target.value)}>
              {ACTIVITIES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
          {showProduct && (
            <label>
              Product{activity === 'Fertilize' ? '' : ' (optional)'}
              <select name="product" required={activity === 'Fertilize'}>
                <option value="">{activity === 'Fertilize' ? 'Select product' : 'No product'}</option>
                {g.products
                  .filter((p) => !p.retiredOn)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            Every (days)
            <input name="interval" type="number" inputMode="numeric" min="1" max="365" required />
          </label>
          <label>
            First review
            <input name="start" type="date" defaultValue={today()} required />
          </label>
        </div>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button disabled={!ids.length}>
          {ids.length > 1 ? `Add reminder for ${ids.length} plants` : 'Add reminder'}
        </button>
      </div>
    </form>
  );
}
