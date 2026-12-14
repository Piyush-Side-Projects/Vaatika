import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Leaf } from 'lucide-react';
import { Dialog } from '../ui/Dialog';
import { catalogById, type CatalogPlant } from '../data/catalog';
import { searchOnline, similarInGarden, suggestPlants, withoutDuplicates, type Suggestion } from '../suggest';
import { parseProfile, stages } from '../plant-profile';
import { errorText, today, uid, type Garden, type Plant } from '../model';
import { artFor } from '../plant-art-match';
import { ArtTile, plantArtKey } from '../ui/PlantAvatar';
import { SearchInput } from '../ui/SearchInput';
import { LengthField } from '../ui/LengthField';

type Draft = {
  name: string;
  species: string;
  catalogId?: string;
  variety: string;
  zoneId: string;
  stage: string;
  plantedOn: string;
  potLitres: string;
  potDiameter: string;
  sunlight: string;
  soilPh: string;
  soilMix: string;
  notes: string;
};

const toDraft = (p: Plant | null, zoneId: string): Draft => ({
  name: p?.name || '',
  species: p?.species || '',
  catalogId: p?.catalogId,
  variety: p?.variety || '',
  zoneId: p?.zoneId || zoneId,
  stage: p?.stage || 'Unknown',
  plantedOn: p?.plantedOn || '',
  potLitres: p?.potLitres?.toString() || '',
  potDiameter: p?.potDiameter?.toString() || '',
  sunlight: p?.sunlight || '',
  soilPh: p?.soilPh?.toString() || '',
  soilMix: p?.soilMix || '',
  notes: p?.notes || '',
});

export function PlantFormDialog({
  garden: g,
  editing,
  open,
  onClose,
  save,
  onSaved,
}: {
  garden: Garden;
  editing: Plant | null;
  open: boolean;
  onClose: () => void;
  save: (g: Garden) => void;
  onSaved: (id: string) => void;
}) {
  return (
    <Dialog open={open} title={editing ? `Edit ${editing.name}` : 'Add a plant'} onClose={onClose}>
      {open && (
        <PlantForm
          key={editing?.id || 'new'}
          garden={g}
          editing={editing}
          onClose={onClose}
          save={save}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function PlantForm({
  garden: g,
  editing,
  onClose,
  save,
  onSaved,
}: {
  garden: Garden;
  editing: Plant | null;
  onClose: () => void;
  save: (g: Garden) => void;
  onSaved: (id: string) => void;
}) {
  const [d, setD] = useState<Draft>(() => toDraft(editing, g.zones[0]?.id || ''));
  const [error, setError] = useState('');
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const picked = d.catalogId ? catalogById.get(d.catalogId) : undefined;
  const similar = similarInGarden(g.plants, d.catalogId, d.species).filter((p) => p.id !== editing?.id);

  const pick = (s: Suggestion) => {
    if (s.source === 'catalog') {
      const c = s.plant;
      setD((cur) => ({
        ...cur,
        // Keep a Hindi or local name if that is exactly what was typed ("Anaar"), else use the guide name.
        name: c.aliases.some((a) => a.toLowerCase() === cur.name.trim().toLowerCase())
          ? cur.name.trim()[0].toUpperCase() + cur.name.trim().slice(1)
          : c.name,
        species: c.name,
        catalogId: c.id,
        sunlight: cur.sunlight || c.sun,
        potLitres: cur.potLitres || String(c.potLitres),
      }));
    } else if (s.source === 'garden') {
      const p = s.plant;
      setD((cur) => ({
        ...cur,
        name: `${p.name} 2`,
        species: p.species,
        catalogId: p.catalogId,
        variety: p.variety || '',
        sunlight: p.sunlight || '',
        potLitres: p.potLitres?.toString() || '',
      }));
    } else if (s.source === 'directory') {
      const c = s.plant;
      setD((cur) => ({
        ...cur,
        name: c.aliases.some((a) => a.toLowerCase() === cur.name.trim().toLowerCase())
          ? cur.name.trim()[0].toUpperCase() + cur.name.trim().slice(1)
          : c.name,
        species: c.name,
        catalogId: undefined,
      }));
    } else {
      setD((cur) => ({
        ...cur,
        name: s.name || s.scientific,
        species: s.name || s.scientific,
        catalogId: undefined,
      }));
    }
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      let zones = g.zones;
      let zoneId = d.zoneId;
      if (!zones.length) {
        // First plant: create a default zone so the plant has a home on the layout.
        zoneId = uid();
        zones = [{ id: zoneId, name: 'Rooftop', width: 6, length: 10 }];
      }
      const f = new FormData();
      for (const [k, v] of Object.entries({ ...d, zoneId })) if (typeof v === 'string') f.set(k, v);
      const id = editing?.id || uid();
      const parsed: Plant = { ...parseProfile(f, zones, id), catalogId: d.catalogId };
      let next: Garden;
      if (editing) {
        const moved = editing.zoneId !== parsed.zoneId || editing.potDiameter !== parsed.potDiameter;
        next = {
          ...g,
          plants: g.plants.map((x) =>
            x.id === id ? { ...x, ...parsed, ...(moved ? { x: undefined, y: undefined } : {}) } : x,
          ),
        };
      } else {
        next = { ...g, zones, plants: [...g.plants, { ...parsed, photos: [] }] };
      }
      save(next);
      onSaved(id);
      onClose();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <form onSubmit={submit} noValidate={false}>
      <div className="dialog-body">
        <PlantNameField
          value={d.name}
          onChange={(name) => setD((cur) => ({ ...cur, name }))}
          onPick={pick}
          garden={g}
        />
        {picked && <PickedCard plant={picked} />}
        {similar.length > 0 && (
          <p className="banner">
            <Leaf size={16} aria-hidden="true" />
            Already in your garden: {similar.map((p) => p.name).join(', ')}
          </p>
        )}
        <div className="field-grid">
          <label className="field">
            <span className="field-label">Species or common type</span>
            <input
              value={d.species}
              onChange={(e) =>
                setD({
                  ...d,
                  species: e.target.value,
                  catalogId:
                    d.catalogId && catalogById.get(d.catalogId)?.name === e.target.value
                      ? d.catalogId
                      : undefined,
                })
              }
              required
              maxLength={120}
              placeholder="e.g. Pomegranate"
            />
          </label>
          <label className="field">
            <span className="field-label">
              Variety <small>optional</small>
            </span>
            <input value={d.variety} onChange={set('variety')} maxLength={120} placeholder="e.g. Bhagwa" />
          </label>
        </div>
        <div className="field-grid field-grid-3">
          <label className="field">
            <span className="field-label">Spot</span>
            {g.zones.length ? (
              <select value={d.zoneId} onChange={set('zoneId')} required>
                {g.zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            ) : (
              <input value="Rooftop (created for you)" disabled />
            )}
          </label>
          <label className="field">
            <span className="field-label">In the garden since</span>
            <input type="date" value={d.plantedOn} max={today()} onChange={set('plantedOn')} />
          </label>
          <label className="field">
            <span className="field-label">Stage</span>
            <select value={d.stage} onChange={set('stage')}>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <details className="more-fields">
          <summary>
            Pot, sun and soil <small>optional</small>
          </summary>
          <div className="stack">
            <div className="field-grid">
              <label className="field">
                <span className="field-label">Pot volume (L)</span>
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  value={d.potLitres}
                  onChange={set('potLitres')}
                  inputMode="decimal"
                />
              </label>
              <LengthField
                label="Pot diameter"
                base="cm"
                defaultValue={editing?.potDiameter}
                onChange={(v) => setD((cur) => ({ ...cur, potDiameter: v === undefined ? '' : String(v) }))}
              />
              <label className="field">
                <span className="field-label">Sunlight</span>
                <select value={d.sunlight} onChange={set('sunlight')}>
                  <option value="">Unknown</option>
                  <option>Full sun</option>
                  <option>Partial sun</option>
                  <option>Shade</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">Soil pH</span>
                <input
                  type="number"
                  min="0"
                  max="14"
                  step="0.1"
                  value={d.soilPh}
                  onChange={set('soilPh')}
                  inputMode="decimal"
                />
              </label>
            </div>
            <label className="field">
              <span className="field-label">Soil mix</span>
              <input
                value={d.soilMix}
                onChange={set('soilMix')}
                maxLength={300}
                placeholder="e.g. 40% soil, 30% compost, 30% cocopeat"
              />
            </label>
          </div>
        </details>
        <label className="field">
          <span className="field-label">
            Notes <small>optional</small>
          </span>
          <textarea
            value={d.notes}
            onChange={set('notes')}
            maxLength={4000}
            placeholder="Where you bought it, grafted or seed grown, anything worth remembering"
          />
        </label>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button>{editing ? 'Save changes' : 'Add plant'}</button>
      </div>
    </form>
  );
}

function PickedCard({ plant: c }: { plant: CatalogPlant }) {
  return (
    <div className="picked">
      <ArtTile art={artFor({ catalogId: c.id, name: c.name, kind: c.kind })} />
      <div>
        <strong>{c.name}</strong> <em className="muted">{c.scientific}</em>
        <p>{c.guide}</p>
        <p className="muted" style={{ marginTop: 4 }}>
          {c.sun} · check water about every {c.waterDays} day{c.waterDays > 1 ? 's' : ''} in summer
          {c.feedDays ? ` · feed about every ${c.feedDays} days in season` : ''} · pot {c.potLitres} L or more
        </p>
      </div>
    </div>
  );
}

/** Combobox that suggests plants as you type: bundled lists and your garden, then a live lookup. */
export function PlantNameField({
  value,
  onChange,
  onPick,
  garden,
  label: fieldLabel = 'Plant name',
  required = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onPick: (s: Suggestion) => void;
  garden: Garden;
  label?: string;
  required?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const local = useMemo(() => suggestPlants(value, garden.plants), [value, garden.plants]);
  const items = [...local, ...withoutDuplicates(remote, local)];
  const timer = useRef<number>(undefined);

  useEffect(() => {
    setRemote([]);
    const q = value.trim();
    if (q.length < 3 || !navigator.onLine) return;
    const ctrl = new AbortController();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setLoading(true);
      searchOnline(q, ctrl.signal)
        .then(setRemote)
        .catch(() => setRemote([]))
        .finally(() => setLoading(false));
    }, 350);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer.current);
    };
  }, [value, local]);

  const choose = (s: Suggestion) => {
    onPick(s);
    setOpen(false);
  };
  const label = (s: Suggestion) => (s.source === 'online' ? s.name || s.scientific : s.plant.name);
  const groups: [Suggestion['source'], string][] = [
    ['catalog', 'With growing guide'],
    ['directory', 'More plants'],
    ['garden', 'In your garden'],
    ['online', 'From iNaturalist'],
  ];
  const art = (s: Suggestion) =>
    s.source === 'catalog'
      ? artFor({ catalogId: s.plant.id, name: s.plant.name, kind: s.plant.kind })
      : s.source === 'directory'
        ? artFor({ name: s.plant.name, species: s.plant.scientific, kind: s.plant.kind })
        : s.source === 'garden'
          ? plantArtKey(s.plant)
          : artFor({ name: s.name || s.scientific });

  return (
    <div className="combo">
      <label className="field-label" htmlFor={id}>
        {fieldLabel}
      </label>
      <p className="field-hint" id={`${id}-hint`}>
        Type in English or Hindi, e.g. “anaar”, “tulsi”, “bhindi”
      </p>
      <SearchInput>
        <input
          id={id}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && items[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          required={required}
          maxLength={120}
          aria-describedby={`${id}-hint`}
          value={value}
          placeholder="Start typing a plant…"
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!items.length) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((a) => (a + 1) % items.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => (a - 1 + items.length) % items.length);
            } else if (e.key === 'Enter' && open) {
              e.preventDefault();
              choose(items[active]);
            } else if (e.key === 'Escape') setOpen(false);
          }}
        />
      </SearchInput>
      {open && (items.length > 0 || loading) && (
        <ul className="combo-list" role="listbox" id={`${id}-list`}>
          {groups.map(([source, title]) => {
            const group = items.map((s, i) => [s, i] as const).filter(([s]) => s.source === source);
            if (!group.length) return null;
            return (
              <li key={source} role="presentation">
                <div className="combo-group">{title}</div>
                <ul role="group" aria-label={title} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                  {group.map(([s, i]) => (
                    <li
                      key={i}
                      id={`${id}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      className="combo-option"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        choose(s);
                      }}
                      onMouseEnter={() => setActive(i)}
                    >
                      <ArtTile art={art(s)} size="sm" />
                      <div>
                        <strong>{label(s)}</strong>
                        <span>
                          {s.source === 'catalog' || s.source === 'directory'
                            ? [s.plant.scientific, s.plant.aliases.slice(0, 3).join(', ')]
                                .filter(Boolean)
                                .join(' · ')
                            : s.source === 'garden'
                              ? `${s.plant.species}${s.plant.variety ? ' · ' + s.plant.variety : ''} · add another`
                              : s.detail || s.scientific}
                        </span>
                      </div>
                      {(s.source === 'catalog' || s.source === 'directory') && (
                        <span className="badge kind">{s.plant.kind}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
          {loading && (
            <li className="combo-group" aria-live="polite">
              Searching more plants…
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
