import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type { Garden } from '../model';
import { GardenRecords } from '../GardenRecords';
import { ActivityIcon, activityLabel, ACTIVITIES } from '../ui/icons';
import { longDate } from '../ui/format';
import type { CareRequest } from './CareDialog';

export function JournalPage({
  garden: g,
  save,
  logCare,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  logCare: (r: CareRequest) => void;
}) {
  const [tab, setTab] = useState<'care' | 'notes'>('care');
  const [query, setQuery] = useState('');
  const [activity, setActivity] = useState('');
  const name = (id?: string) => g.plants.find((p) => p.id === id)?.name || '';
  const entries = g.care
    .filter(
      (c) =>
        (!activity || c.activity === activity) &&
        [name(c.plantId), c.notes, c.activity].join(' ').toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const byMonth = new Map<string, typeof entries>();
  for (const e of entries) byMonth.set(e.date.slice(0, 7), [...(byMonth.get(e.date.slice(0, 7)) || []), e]);

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{g.care.length} care entries</p>
          <h1 className="page-title">Journal</h1>
        </div>
        <button
          className="btn"
          onClick={() => logCare({ plantIds: [], activity: 'Water' })}
          disabled={!g.plants.some((p) => !p.archived)}
        >
          <Plus aria-hidden="true" /> Log care
        </button>
      </div>
      <div className="toolbar content">
        <button aria-pressed={tab === 'care'} onClick={() => setTab('care')}>
          Care log
        </button>
        <button aria-pressed={tab === 'notes'} onClick={() => setTab('notes')}>
          Diary and pests
        </button>
      </div>
      {tab === 'notes' ? (
        <GardenRecords garden={g} save={save} journal />
      ) : (
        <>
          <div className="toolbar">
            <div style={{ position: 'relative', flex: '2 1 240px' }}>
              <Search
                size={17}
                aria-hidden="true"
                style={{ position: 'absolute', left: 12, top: 12, color: 'var(--ink-3)' }}
              />
              <input
                aria-label="Search journal"
                placeholder="Search plants or notes"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ paddingLeft: 36 }}
              />
            </div>
            <select
              aria-label="Filter activity"
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
            >
              <option value="">All activities</option>
              {ACTIVITIES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          {!entries.length && (
            <div className="card empty">
              <h3>No entries yet</h3>
              <p>Log watering, feeding and sprays and they appear here, newest first.</p>
            </div>
          )}
          {[...byMonth].map(([month, list]) => (
            <section key={month} className="card" style={{ marginBottom: 14 }}>
              <div className="card-head">
                <h3>
                  {new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(
                    new Date(month + '-01T00:00:00'),
                  )}
                </h3>
                <span className="muted">{list.length}</span>
              </div>
              <ul className="timeline">
                {list.map((c) => {
                  const product = g.products.find((p) => p.id === c.productId);
                  return (
                    <li key={c.id}>
                      <ActivityIcon activity={c.activity} />
                      <div style={{ flex: 1 }}>
                        <strong>
                          {activityLabel[c.activity] || c.activity} {name(c.plantId)}
                        </strong>
                        <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>
                          {[product && `${product.name} ${c.quantity ?? ''} ${c.unit ?? ''}`.trim(), c.notes]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>
                      <time dateTime={c.date}>{longDate(c.date)}</time>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
