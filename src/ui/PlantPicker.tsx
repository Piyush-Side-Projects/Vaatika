import { useMemo, useState } from 'react';
import type { Garden, Plant } from '../model';
import { formatLength } from '../units';
import { SearchInput } from './SearchInput';
import { PlantAvatar } from './PlantAvatar';
import { useUnits } from './LengthField';

const since = (d: string) =>
  new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(new Date(d + 'T00:00:00'));

/**
 * Choose several plants from a compact, scrollable list: one row per plant with what tells
 * look-alikes apart (variety, spot, pot, since when), a search box and Select all / Clear.
 */
export function PlantPicker({
  garden: g,
  plants,
  value,
  onChange,
}: {
  garden: Garden;
  plants: Plant[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const units = useUnits();
  const [query, setQuery] = useState('');
  const sorted = useMemo(
    () =>
      plants
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name) || (a.plantedOn || '').localeCompare(b.plantedOn || '')),
    [plants],
  );
  const zone = (p: Plant) => g.zones.find((z) => z.id === p.zoneId)?.name;
  const detail = (p: Plant) =>
    [
      p.variety,
      zone(p),
      p.potDiameter ? `${formatLength(p.potDiameter, 'cm', units)} pot` : '',
      p.plantedOn ? `since ${since(p.plantedOn)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  const q = query.trim().toLowerCase();
  const shown = q
    ? sorted.filter((p) => [p.name, p.species, p.variety, zone(p)].join(' ').toLowerCase().includes(q))
    : sorted;
  const chosen = new Set(value);
  const allShown = shown.length > 0 && shown.every((p) => chosen.has(p.id));

  return (
    <fieldset className="plant-picker">
      <legend className="picker-legend">
        <span className="field-label">Plants</span>
        <span className="picker-count" aria-live="polite">
          {value.length} of {plants.length} selected
        </span>
      </legend>
      <div className="picker-tools">
        {plants.length > 6 && (
          <SearchInput>
            <input
              type="search"
              aria-label="Find plants"
              placeholder="Find a plant"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </SearchInput>
        )}
        <div className="picker-actions">
          <button
            type="button"
            className="btn-quiet btn-sm"
            disabled={allShown}
            onClick={() => onChange([...new Set([...value, ...shown.map((p) => p.id)])])}
          >
            {q ? `Select ${shown.length} shown` : 'Select all'}
          </button>
          <button
            type="button"
            className="btn-quiet btn-sm"
            disabled={!value.length}
            onClick={() => onChange([])}
          >
            Clear
          </button>
        </div>
      </div>
      <div className="picker-list" role="group" aria-label="Plants">
        {shown.map((p) => (
          <label key={p.id} className="picker-row check" data-checked={chosen.has(p.id) || undefined}>
            <input
              type="checkbox"
              checked={chosen.has(p.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...value, p.id] : value.filter((i) => i !== p.id))
              }
            />
            <PlantAvatar plant={p} />
            <span className="picker-text">
              <strong>{p.name}</strong>
              <small>{detail(p) || p.species}</small>
            </span>
          </label>
        ))}
        {!shown.length && <p className="muted picker-empty">No plants match “{query.trim()}”.</p>}
      </div>
    </fieldset>
  );
}
