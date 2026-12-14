import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { amount, careBatches, deleteCareBatch, type CareBatch, type Garden } from '../model';
import { Dialog } from '../ui/Dialog';
import { GardenRecords } from '../GardenRecords';
import { ActivityIcon, activityLabel, ACTIVITIES } from '../ui/icons';
import { longDate } from '../ui/format';
import { SearchInput } from '../ui/SearchInput';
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
  const [removing, setRemoving] = useState<CareBatch | null>(null);
  const name = (id?: string) => g.plants.find((p) => p.id === id)?.name || '';
  const productName = (id: string) => g.products.find((p) => p.id === id)?.name || 'Deleted item';
  const all = careBatches(g);
  // A log made for several plants or with a mix of products is one entry.
  const entries = all
    .filter(
      (b) =>
        (!activity || b.activity === activity) &&
        [...b.plantIds.map(name), ...b.products.map((p) => productName(p.productId)), b.notes, b.activity]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const byMonth = new Map<string, typeof entries>();
  for (const e of entries) byMonth.set(e.date.slice(0, 7), [...(byMonth.get(e.date.slice(0, 7)) || []), e]);

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {all.length} care {all.length === 1 ? 'entry' : 'entries'}
          </p>
          <h1 className="page-title">Journal</h1>
        </div>
        <button
          className="btn"
          onClick={() => logCare({ plantIds: [], activity: 'Water' })}
          disabled={!g.plants.some((p) => !p.diedOn)}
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
          <div className="filter-bar">
            <SearchInput>
              <input
                type="search"
                aria-label="Search journal"
                placeholder="Search plants or notes"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </SearchInput>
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
                {list.map((b) => (
                  <JournalEntry
                    key={b.key}
                    batch={b}
                    name={name}
                    productName={productName}
                    onEdit={() => logCare({ plantIds: b.plantIds, activity: b.activity, batchKey: b.key })}
                    onDelete={() => setRemoving(b)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
      <Dialog open={!!removing} title="Delete this care log?" onClose={() => setRemoving(null)}>
        {removing && (
          <>
            <div className="dialog-body">
              <p>
                {activityLabel[removing.activity] || removing.activity}{' '}
                {removing.plantIds.length === 1
                  ? name(removing.plantIds[0])
                  : `${removing.plantIds.length} plants`}{' '}
                on {longDate(removing.date)} will be removed from the journal and from each plant's history.
              </p>
              {removing.products.length > 0 && (
                <p className="muted">
                  Goes back into stock:{' '}
                  {removing.products
                    .map((p) => `${productName(p.productId)} ${amount(p.total)} ${p.unit}`)
                    .join(', ')}
                  .
                </p>
              )}
            </div>
            <div className="dialog-foot">
              <button type="button" className="btn-quiet" onClick={() => setRemoving(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  save(deleteCareBatch(g, removing.key));
                  setRemoving(null);
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Delete
              </button>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}

/** One care log: who it was for, each product's total, and how it was split between plants. */
function JournalEntry({
  batch: b,
  name,
  productName,
  onEdit,
  onDelete,
}: {
  batch: CareBatch;
  name: (id: string) => string;
  productName: (id: string) => string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const many = b.plantIds.length > 1;
  const names = b.plantIds.map(name);
  const shown =
    names.length > 4 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
  return (
    <li className="journal-entry">
      <ActivityIcon activity={b.activity} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="journal-entry-head">
          <strong>
            {activityLabel[b.activity] || b.activity} {many ? `${b.plantIds.length} plants` : names[0]}
          </strong>
          <time dateTime={b.date}>{longDate(b.date)}</time>
        </div>
        {many && <div className="journal-entry-plants">{shown}</div>}
        <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>
          {[
            b.products
              .map((p) => `${productName(p.productId)} ${amount(p.total)} ${p.unit}${many ? ' total' : ''}`)
              .join(' + '),
            b.notes,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        {many && b.products.length > 0 && (
          <details className="journal-split">
            <summary>Split by plant</summary>
            <ul>
              {b.plantIds.map((id) => (
                <li key={id}>
                  <span>{name(id)}</span>
                  <span>
                    {b.products
                      .filter((p) => p.perPlant[id] != null)
                      .map((p) => `${productName(p.productId)} ${amount(p.perPlant[id])} ${p.unit}`)
                      .join(' + ')}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="journal-entry-actions">
          <button type="button" className="btn-quiet btn-sm" onClick={onEdit}>
            <Pencil size={14} aria-hidden="true" /> Edit
          </button>
          <button type="button" className="btn-quiet btn-sm" onClick={onDelete}>
            <Trash2 size={14} aria-hidden="true" /> Delete
          </button>
        </div>
      </div>
    </li>
  );
}
