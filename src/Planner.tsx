import { useRef, useState } from 'react';
import { type Garden, uid, errorText } from './model';
import { position, radius, overlaps } from './layout';
import { ART } from './ui/PlantArt';
import { PlantAvatar, plantArtKey } from './ui/PlantAvatar';
import { LengthField, useUnits } from './ui/LengthField';
import { formatLength, gridStep } from './units';
export function Planner({
  garden: g,
  save,
  openPlant,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  openPlant: (id: string) => void;
}) {
  const [zone, Z] = useState(''),
    [selected, S] = useState(''),
    [zoom, V] = useState(1),
    [snap, G] = useState(true),
    [error, E] = useState(''),
    [formKey, setFormKey] = useState(0);
  const units = useUnits();
  const grid = gridStep(units);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<string | null>(null);
  const z = g.zones.find((x) => x.id === zone) || g.zones[0];
  const plants = g.plants.filter((p) => !p.diedOn && p.zoneId === z?.id);
  const p = g.plants.find((p) => p.id === selected && !p.diedOn);
  const place = (id: string, x: number, y: number) => {
    try {
      const a = g.plants.find((p) => p.id === id && !p.diedOn);
      if (!a || !z) throw Error('Select a plant and zone');
      const next = { ...a, zoneId: z.id, ...position(a, z, x, y, snap ? grid : 0) };
      if (overlaps(next, g.plants)) throw Error('Pots overlap; choose another position');
      save({ ...g, plants: g.plants.map((q) => (q.id === id ? next : q)) });
      E('');
    } catch (e) {
      E(errorText(e));
    }
  };
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
    return pt;
  };
  return (
    <section>
      <form
        key={formKey}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const name = String(f.get('name')).trim(),
            width = Number(f.get('width')),
            length = Number(f.get('length'));
          if (!name || ![width, length].every((n) => Number.isFinite(n) && n >= 0.1 && n <= 1000)) {
            E('Enter a width and a length for the spot');
            return;
          }
          const id = uid();
          save({ ...g, zones: [...g.zones, { id, name, width, length }] });
          Z(id);
          S('');
          E('');
          setFormKey((k) => k + 1);
        }}
      >
        <h3>Add a spot</h3>
        <div className="field-row" style={{ alignItems: 'end' }}>
          <label className="field">
            Name
            <input
              name="name"
              required
              maxLength={80}
              aria-label="e.g. East parapet"
              placeholder="e.g. East parapet"
            />
          </label>
          <LengthField label="Width" base="m" name="width" required plainLabel />
          <LengthField label="Length" base="m" name="length" required plainLabel />
          <button>Add spot</button>
        </div>
      </form>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {!z && (
        <p className="muted list-empty">
          <strong>No spots yet</strong>
          Add a spot above, such as Terrace or East parapet, with its width and length. Then you can place
          your plants on it.
        </p>
      )}
      {z && (
        <>
          <div className="plant-toolbar">
            <select
              aria-label="Garden zone"
              value={z.id}
              onChange={(e) => {
                Z(e.target.value);
                S('');
              }}
            >
              {g.zones.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <label>
              Zoom{' '}
              <input
                type="range"
                min="1"
                max="3"
                step=".25"
                value={zoom}
                onChange={(e) => V(Number(e.target.value))}
              />
            </label>
            <label>
              <input type="checkbox" checked={snap} onChange={(e) => G(e.target.checked)} />{' '}
              {units === 'metric' ? '25 cm' : '1 ft'} grid
            </label>
          </div>
          <p>
            {formatLength(z.width, 'm', units)} × {formatLength(z.length, 'm', units)} · {plants.length}{' '}
            {plants.length === 1 ? 'plant' : 'plants'} ·{' '}
            {plants.filter((p) => p.x == null || p.y == null).length} unplaced
          </p>
          <label>
            Plant to place or move
            <select value={selected} onChange={(e) => S(e.target.value)}>
              <option value="">Select plant</option>
              {g.plants
                .filter((p) => !p.diedOn)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({g.zones.find((z) => z.id === a.zoneId)?.name})
                  </option>
                ))}
            </select>
          </label>
          <p>Tap a location to place the selected plant, or drag a pot. Scroll to pan when zoomed.</p>
          <div className="planner-scroll">
            <svg
              ref={svg}
              viewBox={`0 0 ${z.width} ${z.length}`}
              style={{ width: zoom * 100 + '%', height: 'auto', display: 'block', touchAction: 'none' }}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget || (e.target as Element).tagName === 'rect') {
                  drag.current = selected || null;
                  if (drag.current) e.currentTarget.setPointerCapture(e.pointerId);
                }
              }}
              onPointerUp={(e) => {
                const pt = point(e);
                if (drag.current && pt) place(drag.current, pt.x, pt.y);
                drag.current = null;
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
            >
              <defs>
                <pattern id="grid" width={grid} height={grid} patternUnits="userSpaceOnUse">
                  <path
                    className="grid-line"
                    d={`M ${grid} 0 L 0 0 0 ${grid}`}
                    fill="none"
                    strokeWidth=".008"
                  />
                </pattern>
              </defs>
              <rect className="bed" width={z.width} height={z.length} />
              {snap && <rect width={z.width} height={z.length} fill="url(#grid)" />}
              {plants
                .filter((a) => a.x != null && a.y != null)
                .map((a) => (
                  <g
                    key={a.id}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      S(a.id);
                      drag.current = a.id;
                      svg.current?.setPointerCapture(e.pointerId);
                    }}
                  >
                    <circle
                      cx={a.x}
                      cy={a.y}
                      r={radius(a)}
                      className={a.id === selected ? 'pot selected' : 'pot'}
                      strokeWidth=".015"
                    />
                    <svg
                      x={a.x! - radius(a) * 0.8}
                      y={a.y! - radius(a) * 0.8}
                      width={radius(a) * 1.6}
                      height={radius(a) * 1.6}
                      viewBox="0 0 64 64"
                      pointerEvents="none"
                    >
                      {ART[plantArtKey(a)]}
                    </svg>
                    <text
                      className="pot-label"
                      x={a.x}
                      y={a.y! + radius(a) + 0.08}
                      fontSize={0.09}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      pointerEvents="none"
                    >
                      {a.name.length > 10 ? a.name.slice(0, 9) + '…' : a.name}
                    </text>
                  </g>
                ))}
            </svg>
          </div>
          {p && (
            <article>
              <div className="record-head">
                <PlantAvatar plant={p} />
                <h3>{p.name}</h3>
              </div>
              <p>
                {p.potDiameter
                  ? `${formatLength(p.potDiameter, 'cm', units)} pot`
                  : `Pot size not recorded, drawn as ${formatLength(30, 'cm', units)}`}{' '}
                ·{' '}
                {p.zoneId === z.id && p.x != null && p.y != null
                  ? `${formatLength(p.x, 'm', units)} from the left, ${formatLength(p.y, 'm', units)} from the top`
                  : 'Not placed in this spot yet'}
              </p>
              <div className="row-buttons">
                <button className="btn-quiet" onClick={() => openPlant(p.id)}>
                  Open plant profile
                </button>
                <button
                  className="btn-quiet"
                  onClick={() =>
                    save({
                      ...g,
                      plants: g.plants.map((a) => (a.id === p.id ? { ...a, x: undefined, y: undefined } : a)),
                    })
                  }
                >
                  Remove placement
                </button>
              </div>
              <form
                className="coords-form"
                key={p.id + units + (p.x ?? '') + ':' + (p.y ?? '')}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  place(p.id, Number(f.get('x')), Number(f.get('y')));
                }}
              >
                <h4>Place by measurement</h4>
                <div className="field-row">
                  <LengthField
                    label="From the left (X)"
                    base="m"
                    name="x"
                    required
                    defaultValue={p.zoneId === z.id ? p.x : undefined}
                  />
                  <LengthField
                    label="From the top (Y)"
                    base="m"
                    name="y"
                    required
                    defaultValue={p.zoneId === z.id ? p.y : undefined}
                  />
                </div>
                <button>Set position</button>
              </form>
            </article>
          )}
        </>
      )}
    </section>
  );
}
