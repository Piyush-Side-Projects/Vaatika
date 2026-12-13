import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, BookOpen, Camera, Pencil, Plus, Sprout, Trash2 } from 'lucide-react';
import { errorText, today, uid, type Garden, type Plant } from '../model';
import { tasks } from '../care-engine';
import { deletePlant, observe } from '../garden-tools';
import { catalogById } from '../data/catalog';
import { PlantAvatar } from '../ui/PlantAvatar';
import { ActivityIcon, actClass, activityIcon, activityLabel, ACTIVITIES } from '../ui/icons';
import { age, longDate, relativeDay, shortDate } from '../ui/format';
import { Dialog } from '../ui/Dialog';
import { SearchInput } from '../ui/SearchInput';
import { PlantFormDialog } from './PlantForm';
import type { CareRequest } from './CareDialog';
import type { GardenStore } from '../data/store';

type Props = {
  garden: Garden;
  save: (g: Garden) => void;
  selectedId?: string;
  select: (id?: string) => void;
  logCare: (r: CareRequest) => void;
  store: GardenStore;
};

export function PlantsPage({ garden: g, save, selectedId, select, logCare, store }: Props) {
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('');
  const [archived, setArchived] = useState(false);
  const [form, setForm] = useState<{ open: boolean; editing: Plant | null }>({ open: false, editing: null });
  const date = today();
  const due = useMemo(() => tasks(g, date, 60), [g, date]);
  const lastCare = useMemo(() => {
    const m = new Map<string, { activity: string; date: string }>();
    for (const c of g.care) {
      const cur = m.get(c.plantId);
      if (!cur || c.date >= cur.date) m.set(c.plantId, c);
    }
    return m;
  }, [g.care]);

  const list = g.plants.filter(
    (p) =>
      !!p.archived === archived &&
      (!zone || p.zoneId === zone) &&
      [p.name, p.species, p.variety].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  const wide = window.innerWidth > 980;
  // Only show a plant that is in the list as filtered, so an archived or deleted plant
  // never lingers in the detail pane.
  const selected = list.find((p) => p.id === selectedId) || (wide ? list[0] : undefined);
  /** After a plant leaves the list, move to its neighbour (or back to the list on small screens). */
  const removed = (id: string) => {
    const i = list.findIndex((p) => p.id === id);
    const next = list[i + 1] || list[i - 1];
    select(wide ? next?.id : undefined);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">{g.plants.filter((p) => !p.archived).length} plants in your vaatika</p>
          <h1 className="page-title">Plants</h1>
        </div>
        <button className="btn" onClick={() => setForm({ open: true, editing: null })}>
          <Plus aria-hidden="true" /> Add plant
        </button>
      </div>

      {!g.plants.length ? (
        <div className="card empty">
          <Sprout aria-hidden="true" />
          <h3>Your garden ledger starts here</h3>
          <p>
            Add your first plant. Start typing its name, in English or Hindi, and Vaatika fills in the care
            basics.
          </p>
          <p style={{ marginTop: 16 }}>
            <button className="btn" onClick={() => setForm({ open: true, editing: null })}>
              <Plus aria-hidden="true" /> Add your first plant
            </button>
          </p>
        </div>
      ) : (
        <div className="plants-layout">
          <div>
            <div className="filter-bar filter-bar-stacked">
              <SearchInput>
                <input
                  type="search"
                  aria-label="Search plants"
                  placeholder="Search plants"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </SearchInput>
              <select aria-label="Filter by spot" value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value="">All spots</option>
                {g.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
              <label className="toggle-chip">
                <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
                Archived
              </label>
            </div>
            <div className="plant-list" role="list">
              {list.map((p) => {
                const next = due.find((t) => t.plantId === p.id);
                const last = lastCare.get(p.id);
                return (
                  <button
                    key={p.id}
                    role="listitem"
                    className="plant-row"
                    aria-current={selected?.id === p.id}
                    onClick={() => select(p.id)}
                  >
                    <PlantAvatar plant={p} />
                    <span style={{ minWidth: 0 }}>
                      <strong>{p.name}</strong>
                      <span>
                        {p.species}
                        {p.variety ? ` · ${p.variety}` : ''} · {g.zones.find((z) => z.id === p.zoneId)?.name}
                      </span>
                    </span>
                    <span className="meta">
                      {next ? (
                        <span
                          className={`badge ${next.status === 'overdue' ? 'tone-alert' : next.status === 'today' ? 'tone-caution' : ''}`}
                        >
                          {next.activity} {relativeDay(next.due)}
                        </span>
                      ) : last ? (
                        <span className="badge">
                          {activityLabel[last.activity] || last.activity} {relativeDay(last.date)}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
              {!list.length && (
                <p className="muted list-empty">{archived ? 'No archived plants.' : 'No plants match.'}</p>
              )}
            </div>
          </div>
          {selected && (
            <PlantDetail
              key={selected.id}
              garden={g}
              plant={selected}
              save={save}
              logCare={logCare}
              store={store}
              edit={() => setForm({ open: true, editing: selected })}
              onRemoved={removed}
            />
          )}
        </div>
      )}
      <PlantFormDialog
        garden={g}
        open={form.open}
        editing={form.editing}
        onClose={() => setForm({ open: false, editing: null })}
        save={save}
        onSaved={select}
      />
    </>
  );
}

function PlantDetail({
  garden: g,
  plant: p,
  save,
  logCare,
  edit,
  store,
  onRemoved,
}: {
  garden: Garden;
  plant: Plant;
  save: (g: Garden) => void;
  logCare: (r: CareRequest) => void;
  edit: () => void;
  store: GardenStore;
  onRemoved: (id: string) => void;
}) {
  const [harvest, setHarvest] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const guide = p.catalogId ? catalogById.get(p.catalogId) : undefined;
  const date = today();
  const rules = (g.careRules || []).filter((r) => r.plantId === p.id);
  const upcoming = tasks(g, date, 365).filter((t) => t.plantId === p.id);
  const history = [
    ...g.care
      .filter((c) => c.plantId === p.id)
      .map((c) => ({
        id: c.id,
        date: c.date,
        activity: c.activity,
        text: [
          g.products.find((x) => x.id === c.productId)?.name,
          c.quantity != null ? `${c.quantity} ${c.unit || ''}` : '',
          c.notes,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    ...(g.observations || [])
      .filter((o) => o.plantId === p.id)
      .map((o) => ({
        id: o.id,
        date: o.date,
        activity: o.kind === 'Harvest' ? 'Harvest' : o.kind,
        text: [
          o.height != null && `Height ${o.height} cm`,
          o.weight != null && `${o.weight} kg`,
          o.count != null && `${o.count} pieces`,
          o.notes,
        ]
          .filter(Boolean)
          .join(' · '),
      })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const addPhoto = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const photo = await store.addPhoto(file);
      save({
        ...g,
        plants: g.plants.map((x) => (x.id === p.id ? { ...x, photos: [...(x.photos || []), photo] } : x)),
      });
      setError('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card" aria-label={`${p.name} details`} style={{ margin: 0 }}>
      <div className="plant-hero">
        <PlantAvatar plant={p} large />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{p.name}</h2>
          <p className="scientific">
            {guide?.scientific || p.species}
            {p.variety ? ` · ${p.variety}` : ''}
          </p>
          <p style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge tone-good">{p.stage}</span>
            <span className="badge">{g.zones.find((z) => z.id === p.zoneId)?.name}</span>
            {p.plantedOn && (
              <span className="badge">
                Since {longDate(p.plantedOn)} · {age(p.plantedOn)}
              </span>
            )}
            {p.archived && <span className="badge tone-caution">Archived</span>}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-quiet icon-btn" aria-label="Edit plant" title="Edit" onClick={edit}>
            <Pencil size={17} />
          </button>
          <button
            className="btn-quiet icon-btn"
            aria-label={p.archived ? 'Restore plant' : 'Archive plant'}
            title={p.archived ? 'Restore' : 'Archive (keeps its history)'}
            onClick={() => {
              save(setArchived(g, p.id, !p.archived));
              onRemoved(p.id);
            }}
          >
            {p.archived ? <ArchiveRestore size={17} /> : <Archive size={17} />}
          </button>
          <button
            className="btn-quiet icon-btn danger"
            aria-label="Delete plant permanently"
            title="Delete permanently"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>

      {!p.archived && (
        <div className="care-actions" style={{ marginBottom: 22 }}>
          {[...ACTIVITIES, 'Harvest'].map((a) => {
            const Icon = activityIcon[a];
            return (
              <button
                key={a}
                className={`care-btn ${actClass(a)}`}
                onClick={() =>
                  a === 'Harvest' ? setHarvest(true) : logCare({ plantIds: [p.id], activity: a })
                }
              >
                <Icon aria-hidden="true" />
                {a}
              </button>
            );
          })}
        </div>
      )}

      <div className="stack">
        <section>
          <div className="card-head">
            <h3>Reminders</h3>
          </div>
          {upcoming.length ? (
            <ul className="timeline">
              {upcoming.map((t) => (
                <li key={t.id}>
                  <ActivityIcon activity={t.activity} />
                  <div style={{ flex: 1 }}>
                    <strong>{t.activity}</strong>
                    <div className="muted" style={{ fontSize: 13 }}>
                      every {rules.find((r) => t.id.startsWith(r.id))?.intervalDays} days · next{' '}
                      {relativeDay(t.due)}
                    </div>
                  </div>
                  <span
                    className={`badge ${t.status === 'overdue' ? 'tone-alert' : t.status === 'today' ? 'tone-caution' : ''}`}
                  >
                    {shortDate(t.due)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No reminders. Set them up under Care plan.</p>
          )}
        </section>

        <section>
          <div className="card-head">
            <h3>Care history</h3>
            <span className="muted">{history.length} entries</span>
          </div>
          {history.length ? (
            <ul className="timeline">
              {history.slice(0, 30).map((h) => (
                <li key={h.id}>
                  <ActivityIcon activity={h.activity} />
                  <div style={{ flex: 1 }}>
                    <strong>{activityLabel[h.activity] || h.activity}</strong>
                    {h.text && <div style={{ fontSize: 14, color: 'var(--ink-2)' }}>{h.text}</div>}
                  </div>
                  <time dateTime={h.date}>{longDate(h.date)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              Nothing logged yet. Use the buttons above whenever you water, feed or spray.
            </p>
          )}
        </section>

        {guide && (
          <section>
            <div className="card-head">
              <h3>
                <BookOpen size={18} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} />
                Plant guide
              </h3>
            </div>
            <p style={{ marginBottom: 12 }}>{guide.guide}</p>
            <dl className="facts">
              <div>
                <dt>Sun</dt>
                <dd>{guide.sun}</dd>
              </div>
              <div>
                <dt>Watering check</dt>
                <dd>
                  About every {guide.waterDays} day{guide.waterDays > 1 ? 's' : ''} in summer
                </dd>
              </div>
              <div>
                <dt>Feeding</dt>
                <dd>
                  {guide.feedDays
                    ? `About every ${guide.feedDays} days in season`
                    : 'Light feeder; rich soil is enough'}
                </dd>
              </div>
              <div>
                <dt>Pot</dt>
                <dd>{guide.potLitres} L or larger</dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>Watch for</dt>
                <dd>{guide.problems}</dd>
              </div>
            </dl>
          </section>
        )}

        <section>
          <div className="card-head">
            <h3>Profile</h3>
          </div>
          <dl className="facts">
            <div>
              <dt>Pot</dt>
              <dd>
                {[p.potLitres && `${p.potLitres} L`, p.potDiameter && `${p.potDiameter} cm wide`]
                  .filter(Boolean)
                  .join(', ') || 'Not recorded'}
              </dd>
            </div>
            <div>
              <dt>Sunlight</dt>
              <dd>{p.sunlight || 'Not recorded'}</dd>
            </div>
            <div>
              <dt>Soil pH</dt>
              <dd>{p.soilPh ?? 'Not tested'}</dd>
            </div>
            <div>
              <dt>Soil mix</dt>
              <dd>{p.soilMix || 'Not recorded'}</dd>
            </div>
            {p.notes && (
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>Notes</dt>
                <dd style={{ whiteSpace: 'pre-wrap' }}>{p.notes}</dd>
              </div>
            )}
          </dl>
        </section>

        <section>
          <div className="card-head">
            <h3>Photos</h3>
            <label className="btn btn-quiet btn-sm" style={{ cursor: 'pointer' }}>
              <Camera size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Add photo'}
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                disabled={busy}
                onChange={(e) => void addPhoto(e.target.files?.[0])}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          {p.photos?.length ? (
            <div className="plant-photos">
              {p.photos.map((a, i) => (
                <figure key={a.id || i}>
                  {a.url ? (
                    <img src={a.url} alt={`${p.name} on ${a.date}`} loading="lazy" />
                  ) : (
                    <div className="avatar lg" />
                  )}
                  <figcaption>{longDate(a.date)}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="muted">Add a photo now and then to see how {p.name} grows.</p>
          )}
        </section>
      </div>

      <Dialog open={confirmDelete} title={`Delete ${p.name}?`} onClose={() => setConfirmDelete(false)}>
        <div className="dialog-body">
          <p>
            This permanently removes {p.name}
            {history.length
              ? `, its ${history.length} care and journal entr${history.length === 1 ? 'y' : 'ies'}`
              : ''}
            {rules.length ? `, ${rules.length} reminder${rules.length === 1 ? '' : 's'}` : ''}
            {p.photos?.length ? ` and ${p.photos.length} photo${p.photos.length === 1 ? '' : 's'}` : ''}. It
            cannot be undone. Purchases linked to it stay in your expenses.
          </p>
          {!p.archived && (
            <p className="muted" style={{ fontSize: 14 }}>
              If it died or was given away, archiving hides it but keeps its history.
            </p>
          )}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn-quiet" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
          {!p.archived && (
            <button
              type="button"
              className="btn-quiet"
              onClick={() => {
                setConfirmDelete(false);
                save(setArchived(g, p.id, true));
                onRemoved(p.id);
              }}
            >
              <Archive size={16} aria-hidden="true" /> Archive instead
            </button>
          )}
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              setConfirmDelete(false);
              save(deletePlant(g, p.id));
              onRemoved(p.id);
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Delete permanently
          </button>
        </div>
      </Dialog>

      <Dialog open={harvest} title={`Harvest from ${p.name}`} onClose={() => setHarvest(false)}>
        <HarvestForm
          onCancel={() => setHarvest(false)}
          onSave={(o) => {
            save(observe(g, { id: uid(), kind: 'Harvest', plantId: p.id, ...o }));
            setHarvest(false);
          }}
        />
      </Dialog>
    </article>
  );
}

function HarvestForm({
  onSave,
  onCancel,
}: {
  onSave: (o: { date: string; weight?: number; count?: number; notes: string }) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const n = (k: string) => (String(f.get(k) || '').trim() ? Number(f.get(k)) : undefined);
        try {
          onSave({
            date: String(f.get('date')),
            weight: n('weight'),
            count: n('count'),
            notes: String(f.get('notes') || ''),
          });
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <div className="dialog-body">
        <div className="field-row">
          <label className="field">
            Date
            <input name="date" type="date" defaultValue={today()} max={today()} required />
          </label>
          <label className="field">
            Weight (kg)
            <input name="weight" type="number" min="0" step="any" inputMode="decimal" />
          </label>
          <label className="field">
            Count
            <input name="count" type="number" min="0" step="1" inputMode="numeric" />
          </label>
        </div>
        <label className="field">
          Notes
          <textarea name="notes" maxLength={2000} />
        </label>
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
        <button>Save harvest</button>
      </div>
    </form>
  );
}

function setArchived(g: Garden, id: string, archived: boolean): Garden {
  return {
    ...g,
    plants: g.plants.map((x) =>
      x.id === id ? { ...x, archived, archivedAt: archived ? new Date().toISOString() : undefined } : x,
    ),
  };
}
