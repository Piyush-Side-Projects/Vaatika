import { useMemo, useState } from 'react';
import { BookOpen, Camera, HeartCrack, Pencil, Plus, Sprout, Trash2, X } from 'lucide-react';
import {
  amount,
  careBatches,
  errorText,
  isAlive,
  markDead,
  revive,
  today,
  uid,
  type Garden,
  type Plant,
} from '../model';
import { tasks } from '../care-engine';
import { deletePlant, observe } from '../garden-tools';
import { catalogById } from '../data/catalog';
import { PlantAvatar } from '../ui/PlantAvatar';
import { ActivityIcon, actClass, activityIcon, activityLabel, ACTIVITIES } from '../ui/icons';
import { age, longDate, relativeDay, shortDate } from '../ui/format';
import { Dialog } from '../ui/Dialog';
import { useUnits } from '../ui/LengthField';
import { formatLength } from '../units';
import { SearchInput } from '../ui/SearchInput';
import { useWide } from '../ui/useMedia';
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
  const [status, setStatus] = useState<'alive' | 'dead' | 'all'>('alive');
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
      (status === 'all' || isAlive(p) === (status === 'alive')) &&
      (!zone || p.zoneId === zone) &&
      [p.name, p.species, p.variety].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  const living = g.plants.filter(isAlive).length;
  const dead = g.plants.length - living;
  const zoneName = g.zones.find((z) => z.id === zone)?.name;
  const clearFilters = () => {
    setQuery('');
    setZone('');
    setStatus('alive');
  };
  const wide = useWide();
  // Only show a plant that is in the list as filtered, so a plant that was marked dead or deleted
  // never lingers in the detail pane.
  const selected = list.find((p) => p.id === selectedId) || (wide ? list[0] : undefined);
  /** After a plant leaves the list, move to its neighbour (or back to the list on small screens). */
  const removed = (id: string) => {
    const i = list.findIndex((p) => p.id === id);
    const next = list[i + 1] || list[i - 1];
    select(wide ? next?.id : undefined);
  };

  const detail = (p: Plant) => (
    <PlantDetail
      key={p.id}
      garden={g}
      plant={p}
      save={save}
      logCare={logCare}
      store={store}
      edit={() => setForm({ open: true, editing: p })}
      onRemoved={removed}
      inSheet={!wide}
    />
  );

  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">
            {plural(living, 'plant')} growing{dead ? ` · ${dead} dead` : ''}
          </p>
          <h1 className="page-title">Plants</h1>
        </div>
        <button className="btn" onClick={() => setForm({ open: true, editing: null })}>
          <Plus aria-hidden="true" /> Add plant
        </button>
      </div>

      {!g.plants.length ? (
        <div className="card empty">
          <Sprout aria-hidden="true" />
          <h3>No plants yet</h3>
          <p>
            Tap Add plant to start your garden. Type a plant's name in English or Hindi and Vaatika fills in
            the care basics.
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
            <div className="filter-bar filter-bar-stacked two-selects">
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
              <select
                aria-label="Show living or dead plants"
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
              >
                <option value="alive">Living plants</option>
                <option value="dead">Dead plants{dead ? ` (${dead})` : ''}</option>
                <option value="all">All plants</option>
              </select>
            </div>
            <div className="plant-list" role="list">
              {list.map((p) => {
                const next = due.find((t) => t.plantId === p.id);
                const last = lastCare.get(p.id);
                return (
                  <button
                    key={p.id}
                    role="listitem"
                    className={`plant-row${isAlive(p) ? '' : ' is-dead'}`}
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
                      {!isAlive(p) ? (
                        <span className="badge tone-dead">Dead {shortDate(p.diedOn!)}</span>
                      ) : next ? (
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
                <EmptyList
                  query={query.trim()}
                  zoneName={zoneName}
                  status={status}
                  dead={dead}
                  showDead={() => setStatus('dead')}
                  clear={clearFilters}
                />
              )}
            </div>
          </div>
          {selected && wide && detail(selected)}
        </div>
      )}
      {!wide && (
        <Dialog
          open={!!selected}
          title={selected?.name ?? 'Plant'}
          onClose={() => select(undefined)}
          className="sheet-tall"
        >
          {selected && detail(selected)}
        </Dialog>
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
  inSheet = false,
}: {
  garden: Garden;
  plant: Plant;
  save: (g: Garden) => void;
  logCare: (r: CareRequest) => void;
  edit: () => void;
  store: GardenStore;
  onRemoved: (id: string) => void;
  /** Shown in a phone sheet, which has its own frame. */
  inSheet?: boolean;
}) {
  const [harvest, setHarvest] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [dying, setDying] = useState(false);
  const units = useUnits();
  const alive = isAlive(p);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoToDelete, setPhotoToDelete] = useState<number | null>(null);
  const guide = p.catalogId ? catalogById.get(p.catalogId) : undefined;
  const date = today();
  const rules = (g.careRules || []).filter((r) => r.plantId === p.id);
  const upcoming = tasks(g, date, 365).filter((t) => t.plantId === p.id);
  const history = [
    // A mixed feed is one entry here too, with this plant's share of each product.
    ...careBatches(
      g,
      g.care.filter((c) => c.plantId === p.id),
    ).map((b) => ({
      id: b.key,
      date: b.date,
      activity: b.activity,
      text: [
        b.products
          .map(
            (x) =>
              `${g.products.find((y) => y.id === x.productId)?.name || 'Deleted item'} ${amount(x.total)} ${x.unit}`,
          )
          .join(' + '),
        b.notes,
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
          o.height != null && `Height ${formatLength(o.height, 'cm', units)}`,
          o.canopy != null && `Canopy ${formatLength(o.canopy, 'cm', units)}`,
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

  const deletePhoto = (index: number) => {
    save({
      ...g,
      plants: g.plants.map((x) =>
        x.id === p.id ? { ...x, photos: (x.photos || []).filter((_, i) => i !== index) } : x,
      ),
    });
  };
  const pendingPhoto = photoToDelete != null ? p.photos?.[photoToDelete] : undefined;

  return (
    <article
      className={inSheet ? 'plant-detail in-sheet' : 'card plant-detail'}
      aria-label={`${p.name} details`}
      style={{ margin: 0 }}
    >
      <div className={`plant-hero${alive ? '' : ' is-dead'}`}>
        <PlantAvatar plant={p} large />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{p.name}</h2>
          <p className="scientific">
            {guide?.scientific || p.species}
            {p.variety ? ` · ${p.variety}` : ''}
          </p>
          <p style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {alive ? (
              <span className="badge tone-good">{p.stage}</span>
            ) : (
              <span className="badge tone-dead">Dead</span>
            )}
            <span className="badge">{g.zones.find((z) => z.id === p.zoneId)?.name}</span>
            {p.plantedOn && (
              <span className="badge">
                Since {longDate(p.plantedOn)}
                {alive ? ` · ${age(p.plantedOn)}` : ''}
              </span>
            )}
          </p>
        </div>
        <div className="plant-hero-actions">
          <button className="btn-quiet icon-btn" aria-label="Edit plant" title="Edit" onClick={edit}>
            <Pencil size={17} />
          </button>
          {alive && (
            <button
              className="btn-quiet icon-btn"
              aria-label="Mark as dead"
              title="Mark as dead (keeps its history)"
              onClick={() => setDying(true)}
            >
              <HeartCrack size={17} />
            </button>
          )}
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

      {!alive && (
        <div className="dead-note" role="status">
          <HeartCrack size={20} aria-hidden="true" />
          <div>
            <strong>
              Died on {longDate(p.diedOn!)}
              {p.plantedOn ? `, after ${age(p.plantedOn, p.diedOn)} in the garden` : ''}
            </strong>
            {p.deathNote && <div>{p.deathNote}</div>}
            <div className="muted">Its reminders are paused and its history is kept.</div>
            <button
              className="btn-quiet btn-sm"
              onClick={() => {
                save(revive(g, p.id));
                onRemoved(p.id);
              }}
            >
              <Sprout size={16} aria-hidden="true" /> Mark alive again
            </button>
          </div>
        </div>
      )}

      {alive && (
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
            <p className="muted">
              {alive
                ? `No reminders for ${p.name} yet. Add one in Care plan.`
                : 'No reminders while this plant is marked dead.'}
            </p>
          )}
        </section>

        <section>
          <div className="card-head">
            <h3>Care history</h3>
            <span className="muted">{plural(history.length, 'entry', 'entries')}</span>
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
              {alive
                ? `Nothing logged for ${p.name} yet. Tap Water, Fertilize or Spray above when you do it.`
                : `Nothing was logged for ${p.name}.`}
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
                {[
                  p.potLitres && `${p.potLitres} L`,
                  p.potDiameter && `${formatLength(p.potDiameter, 'cm', units)} wide`,
                ]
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
                  <button
                    type="button"
                    className="photo-remove"
                    aria-label={`Delete photo from ${longDate(a.date)}`}
                    onClick={() => setPhotoToDelete(i)}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                  <figcaption>{longDate(a.date)}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="muted">Add a photo now and then to see how {p.name} grows.</p>
          )}
        </section>
      </div>

      <Dialog open={pendingPhoto != null} title="Delete this photo?" onClose={() => setPhotoToDelete(null)}>
        <div className="dialog-body">
          {pendingPhoto?.url && <img className="photo-confirm" src={pendingPhoto.url} alt="" />}
          <p>
            The photo of {p.name} from {pendingPhoto ? longDate(pendingPhoto.date) : ''} will be removed for
            good. This cannot be undone.
          </p>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn-quiet" onClick={() => setPhotoToDelete(null)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              if (photoToDelete != null) deletePhoto(photoToDelete);
              setPhotoToDelete(null);
            }}
          >
            <Trash2 size={16} aria-hidden="true" /> Yes, delete
          </button>
        </div>
      </Dialog>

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
          {alive && (
            <p className="muted" style={{ fontSize: 14 }}>
              If it died, mark it as dead instead. It leaves your reminders but keeps its history.
            </p>
          )}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn-quiet" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
          {alive && (
            <button
              type="button"
              className="btn-quiet"
              onClick={() => {
                setConfirmDelete(false);
                setDying(true);
              }}
            >
              <HeartCrack size={16} aria-hidden="true" /> Mark as dead instead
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

      <Dialog open={dying} title={`Mark ${p.name} as dead`} onClose={() => setDying(false)}>
        {dying && (
          <DeadForm
            plant={p}
            onCancel={() => setDying(false)}
            onSave={(date, note) => {
              save(markDead(g, p.id, date, note));
              setDying(false);
              onRemoved(p.id);
            }}
          />
        )}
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

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** What to say when the plant list is empty, so it is clear why and what to do next. */
function EmptyList({
  query,
  zoneName,
  status,
  dead,
  showDead,
  clear,
}: {
  query: string;
  zoneName?: string;
  status: 'alive' | 'dead' | 'all';
  dead: number;
  showDead: () => void;
  clear: () => void;
}) {
  const kind = status === 'alive' ? 'living ' : status === 'dead' ? 'dead ' : '';
  let title: string;
  let text: string;
  let action: { label: string; run: () => void } | undefined;
  if (query) {
    title = `No ${kind}plants found for “${query}”`;
    text = `Try a different name${zoneName || status !== 'alive' ? ', or clear the filters' : ''}.`;
    action = { label: 'Clear search', run: clear };
  } else if (zoneName) {
    title = `No ${kind}plants in ${zoneName}`;
    text = 'Choose All spots to see every plant.';
    action = { label: 'Show all spots', run: clear };
  } else if (status === 'alive') {
    title = 'No living plants';
    text = `${plural(dead, 'plant is', 'plants are')} marked dead. Tap Add plant to grow something new.`;
    action = { label: 'Show dead plants', run: showDead };
  } else {
    title = 'No dead plants';
    text = 'When a plant dies, mark it as dead from its page. It shows up here with its history.';
    action = { label: 'Show living plants', run: clear };
  }
  return (
    <div className="list-empty" role="status">
      <strong>{title}</strong>
      {text}
      {action && (
        <div>
          <button className="btn-quiet btn-sm" onClick={action.run}>
            {action.label}
          </button>
        </div>
      )}
    </div>
  );
}

function DeadForm({
  plant: p,
  onSave,
  onCancel,
}: {
  plant: Plant;
  onSave: (date: string, note: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          onSave(String(f.get('date')), String(f.get('note') || ''));
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <div className="dialog-body">
        <p>
          {p.name} stays in your ledger with its care history and photos, marked Dead. Its reminders stop, and
          you can mark it alive again later.
        </p>
        <label className="field">
          <span className="field-label">Date it died</span>
          <input name="date" type="date" defaultValue={today()} min={p.plantedOn} max={today()} required />
        </label>
        <label className="field">
          <span className="field-label">
            Cause or note <small>optional</small>
          </span>
          <textarea name="note" maxLength={500} />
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
        <button>
          <HeartCrack size={16} aria-hidden="true" /> Mark as dead
        </button>
      </div>
    </form>
  );
}
