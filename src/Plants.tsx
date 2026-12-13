import { useState } from 'react';
import { type Garden, type Plant, uid, today } from './model';
import { parseProfile, speciesPresets, stages } from './plant-profile';
export function Plants({
  garden: g,
  save,
  focus,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  focus?: string;
}) {
  const [query, Q] = useState(focus ? g.plants.find((p) => p.id === focus)?.name || '' : ''),
    [zone, Z] = useState(''),
    [archived, A] = useState(false),
    [editing, E] = useState<Plant | null>(null),
    [adding, B] = useState(false),
    [error, X] = useState('');
  const update = (p: Plant) => save({ ...g, plants: g.plants.map((x) => (x.id === p.id ? p : x)) });
  const photo = async (p: Plant, file?: File) => {
    if (!file) return;
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 500000)
        throw Error('Choose a JPEG, PNG or WebP image under 500 KB');
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      update({ ...p, photos: [...(p.photos || []), { date: today(), url }] });
      X('');
    } catch (e) {
      X(String(e));
    }
  };
  return (
    <section>
      <div className="plant-toolbar">
        <input
          aria-label="Search plants"
          placeholder="Search plants or varieties"
          value={query}
          onChange={(e) => Q(e.target.value)}
        />
        <select aria-label="Filter zone" value={zone} onChange={(e) => Z(e.target.value)}>
          <option value="">All zones</option>
          {g.zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={archived} onChange={(e) => A(e.target.checked)} /> Archived
        </label>
        <button
          onClick={() => {
            E(null);
            B(true);
          }}
        >
          Add plant
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {(adding || editing) && (
        <form
          key={editing?.id || 'new'}
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const p = parseProfile(new FormData(e.currentTarget), g.zones, editing?.id || uid());
              save({
                ...g,
                plants: editing
                  ? g.plants.map((x) =>
                      x.id === p.id
                        ? {
                            ...x,
                            ...p,
                            ...(x.zoneId !== p.zoneId || x.potDiameter !== p.potDiameter
                              ? { x: undefined, y: undefined }
                              : {}),
                          }
                        : x,
                    )
                  : [...g.plants, p],
              });
              E(null);
              B(false);
              X('');
            } catch (err) {
              X(String(err));
            }
          }}
        >
          <h3>{editing ? 'Edit plant' : 'New plant'}</h3>
          <label>
            Name
            <input name="name" required defaultValue={editing?.name} />
          </label>
          <label>
            Species
            <input name="species" list="species-presets" required defaultValue={editing?.species} />
          </label>
          <datalist id="species-presets">
            {speciesPresets.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <label>
            Variety
            <input name="variety" defaultValue={editing?.variety} />
          </label>
          <label>
            Zone
            <select name="zoneId" required defaultValue={editing?.zoneId || ''}>
              <option value="">Select zone</option>
              {g.zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Growth stage
            <select name="stage" defaultValue={editing?.stage || 'Unknown'}>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Planting date
            <input name="plantedOn" type="date" defaultValue={editing?.plantedOn} />
          </label>
          <label>
            Pot volume (L)
            <input name="potLitres" type="number" min=".1" step="any" defaultValue={editing?.potLitres} />
          </label>
          <label>
            Pot diameter (cm)
            <input name="potDiameter" type="number" min=".1" step="any" defaultValue={editing?.potDiameter} />
          </label>
          <label>
            Soil pH
            <input name="soilPh" type="number" min="0" max="14" step=".1" defaultValue={editing?.soilPh} />
          </label>
          <label>
            Soil mix
            <textarea name="soilMix" defaultValue={editing?.soilMix} />
          </label>
          <label>
            Sunlight
            <select name="sunlight" defaultValue={editing?.sunlight || ''}>
              <option value="">Unknown</option>
              <option>Full sun</option>
              <option>Partial sun</option>
              <option>Shade</option>
            </select>
          </label>
          <label>
            Notes
            <textarea name="notes" defaultValue={editing?.notes} />
          </label>
          <button>Save profile</button>
          <button
            type="button"
            onClick={() => {
              E(null);
              B(false);
            }}
          >
            Cancel
          </button>
        </form>
      )}
      {g.plants
        .filter(
          (p) =>
            !!p.archived === archived &&
            (!zone || p.zoneId === zone) &&
            [p.name, p.species, p.variety].join(' ').toLowerCase().includes(query.toLowerCase()),
        )
        .map((p) => (
          <article key={p.id}>
            <h3>{p.name}</h3>
            <p>
              {p.species} {p.variety} · {p.stage} · {g.zones.find((z) => z.id === p.zoneId)?.name}
            </p>
            <p>
              Planted: {p.plantedOn || 'Unknown'} · Pot: {p.potLitres ?? 'Unknown'} L · Soil pH:{' '}
              {p.soilPh ?? 'Not tested'}
            </p>
            <p>
              {p.soilMix} {p.sunlight} {p.notes}
            </p>
            <button
              onClick={() => {
                E(p);
                B(false);
              }}
            >
              Edit
            </button>{' '}
            <button
              onClick={() => {
                try {
                  update({ ...p, archived: !p.archived });
                } catch (e) {
                  X(String(e));
                }
              }}
            >
              {p.archived ? 'Restore' : 'Archive'}
            </button>
            <h4>Photo timeline</h4>
            <input
              aria-label="Add plant photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void photo(p, e.target.files?.[0])}
            />
            <div className="plant-photos">
              {(p.photos || []).map((a, i) => (
                <figure key={i}>
                  <img src={a.url} alt={p.name} />
                  <figcaption>{a.date}</figcaption>
                </figure>
              ))}
            </div>
            <h4>Care history</h4>
            {g.care
              .filter((c) => c.plantId === p.id)
              .slice()
              .reverse()
              .map((c) => (
                <p key={c.id}>
                  {c.date} · {c.activity} {g.products.find((x) => x.id === c.productId)?.name}{' '}
                  {c.quantity ?? ''} {g.products.find((x) => x.id === c.productId)?.unit} · {c.notes}
                </p>
              ))}
          </article>
        ))}
    </section>
  );
}
