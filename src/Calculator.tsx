import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  Cylinder,
  FlaskConical,
  Layers,
  Sprout,
  TriangleAlert,
} from 'lucide-react';
import { type Garden, errorText } from './model';
import { sow, germinate } from './garden-tools';
import {
  DIM_LABELS,
  MIX_PARTS,
  POT_SHAPES,
  RECIPES,
  SPRAYERS,
  checkPot,
  dose,
  fillLitres,
  lookupPlant,
  potNeeds,
  recipeFor,
  shapeVolume,
  suggestPot,
  type PlantKindInfo,
  type PotDims,
  type PotShape,
} from './calculators';
import { LengthField, useUnits } from './ui/LengthField';
import { PlantNameField } from './pages/PlantForm';
import { formatLength } from './units';
import type { Suggestion } from './suggest';

export const CALCULATORS = [
  {
    id: 'dilution',
    icon: FlaskConical,
    title: 'Fertiliser & pesticide dilution',
    text: 'How much product to add to your sprayer or watering can, from the rate on the label.',
    covers: ['Fertiliser', 'Pesticide', 'Any tank size'],
  },
  {
    id: 'pot',
    icon: Cylinder,
    title: 'Pot volume & size check',
    text: 'Litres a pot holds and the mix to fill it. Tell it what you are potting and it warns when the pot is too small.',
    covers: ['Cylinder', 'Tapered', 'Rectangular', 'Tapered square', 'Bowl'],
  },
  {
    id: 'soil',
    icon: Layers,
    title: 'Soil mixture',
    text: 'Litres of soil, compost, cocopeat, perlite and sand, with a recipe suited to the plant.',
    covers: ['Fruit trees', 'Vegetables', 'Herbs', 'Succulents'],
  },
  {
    id: 'seeds',
    icon: Sprout,
    title: 'Seed germination',
    text: 'Record seeds sown from your stock and work out how many came up.',
    covers: ['Seeds sown', 'Germination %'],
  },
] as const;

/** Turn a typeahead pick or typed name into what the calculators need to know. */
function infoFrom(s: Suggestion): PlantKindInfo {
  if (s.source === 'catalog') return { name: s.plant.name, kind: s.plant.kind, catalog: s.plant };
  if (s.source === 'directory') return { name: s.plant.name, kind: s.plant.kind };
  if (s.source === 'garden')
    return (
      lookupPlant(s.plant.species) || lookupPlant(s.plant.name) || { name: s.plant.species || s.plant.name }
    );
  const name = s.name || s.scientific;
  return lookupPlant(name) || lookupPlant(s.scientific) || { name };
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const litres = (n: number) =>
  `${n < 10 ? n.toFixed(2).replace(/\.?0+$/, '') : n.toFixed(1).replace(/\.0$/, '')} L`;

export function Calculator({
  garden,
  save,
  tool,
  open,
}: {
  garden: Garden;
  save: (g: Garden) => void;
  tool?: string;
  open: (id?: string) => void;
}) {
  // What is being potted and the pot's volume carry over between the pot and soil calculators.
  const [plantText, setPlantText] = useState('');
  const [picked, setPicked] = useState<PlantKindInfo>();
  const [mixLitres, setMixLitres] = useState('');
  const plant = picked && picked.name === plantText ? picked : lookupPlant(plantText) || undefined;
  const plantField = (
    <PlantNameField
      label="What are you potting?"
      required={false}
      value={plantText}
      onChange={(v) => {
        setPlantText(v);
        setPicked(undefined);
      }}
      onPick={(s) => {
        const info = infoFrom(s);
        setPicked(info);
        setPlantText(info.name);
      }}
      garden={garden}
    />
  );

  const current = CALCULATORS.find((c) => c.id === tool);
  if (!current)
    return (
      <section className="calc-hub" aria-label="Calculators">
        {CALCULATORS.map((c) => (
          <button key={c.id} className="calc-card" onClick={() => open(c.id)}>
            <span className="calc-icon" aria-hidden="true">
              <c.icon />
            </span>
            <span className="calc-card-body">
              <strong>{c.title}</strong>
              <span className="calc-card-text">{c.text}</span>
              <span className="calc-covers">
                {c.covers.map((x) => (
                  <span key={x} className="badge">
                    {x}
                  </span>
                ))}
              </span>
            </span>
            <ArrowRight className="calc-go" aria-hidden="true" />
          </button>
        ))}
      </section>
    );

  return (
    <section className="calc-page">
      <button className="btn btn-ghost btn-sm calc-back" onClick={() => open()}>
        <ArrowLeft aria-hidden="true" /> All calculators
      </button>
      <div className="calc-panel">
        <div className="calc-panel-head">
          <span className="calc-icon" aria-hidden="true">
            <current.icon />
          </span>
          <div>
            <h2>{current.title}</h2>
            <p className="muted">{current.text}</p>
          </div>
        </div>
        {current.id === 'dilution' && <Dilution />}
        {current.id === 'pot' && (
          <PotVolume
            plant={plant}
            plantField={plantField}
            onMix={(l) => {
              setMixLitres(String(Number(l.toFixed(1))));
              open('soil');
            }}
          />
        )}
        {current.id === 'soil' && (
          <SoilMix plant={plant} plantField={plantField} total={mixLitres} setTotal={setMixLitres} />
        )}
        {current.id === 'seeds' && <Seeds garden={garden} save={save} />}
      </div>
    </section>
  );
}

function Result({ children, tone = 'ok' }: { children: ReactNode; tone?: 'ok' | 'warn' | 'alert' }) {
  return (
    <div className={`calc-note calc-note-${tone}`} role={tone === 'ok' ? undefined : 'alert'}>
      {tone === 'ok' ? <CircleCheck aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
      <p>{children}</p>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  suffix,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  hint?: string;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {hint && <span className="field-hint">{hint}</span>}
      <span className={suffix ? 'unit-input' : undefined}>
        <input
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {suffix && <span aria-hidden="true">{suffix}</span>}
      </span>
    </label>
  );
}

// ---------- Dilution ----------

function Dilution() {
  const [kind, setKind] = useState<'Fertiliser' | 'Pesticide'>('Fertiliser');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('ml');
  const [per, setPer] = useState('1');
  const [water, setWater] = useState('');
  let result: ReactNode = null;
  if (amount && per && water) {
    try {
      const d = dose(num(amount), num(per), num(water));
      const tsp = unit === 'ml' ? d / 5 : undefined;
      result = (
        <div className="calc-result">
          <span className="stat-label">Add</span>
          <span className="calc-big">
            {Number(d.toFixed(2))} {unit}
          </span>
          <span className="muted">
            of {kind.toLowerCase()} to {Number(num(water).toFixed(2))} L of water
            {tsp !== undefined &&
              tsp >= 0.25 &&
              d <= 30 &&
              ` · about ${Number(tsp.toFixed(1))} teaspoons (5 ml each)`}
          </span>
        </div>
      );
    } catch (e) {
      result = <Result tone="alert">{errorText(e)}</Result>;
    }
  }
  return (
    <div className="calc-body">
      <div className="segmented" role="group" aria-label="Mixing">
        {(['Fertiliser', 'Pesticide'] as const).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <div className="calc-fields">
        <NumberField
          label="Label rate"
          hint="The amount the label says to use"
          value={amount}
          onChange={setAmount}
        />
        <label className="field">
          <span className="field-label">Unit</span>
          <select value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="ml">ml (liquid)</option>
            <option value="g">g (powder or granules)</option>
          </select>
        </label>
        <NumberField label="Per this much water" value={per} onChange={setPer} suffix="L" />
      </div>
      <div>
        <NumberField label="Water you are mixing" value={water} onChange={setWater} suffix="L" />
        <div className="chip-row calc-chips" role="group" aria-label="Common sizes">
          {SPRAYERS.map((s) => (
            <button
              key={s}
              type="button"
              className="chip"
              aria-pressed={num(water) === s}
              onClick={() => setWater(String(s))}
            >
              {s} L
            </button>
          ))}
        </div>
      </div>
      {result}
      {kind === 'Pesticide' ? (
        <p className="calc-tip">
          Spray in the evening, away from flowers bees are visiting. Wear gloves and a mask, and wait the days
          the label gives before harvesting. Oils like neem need a few drops of liquid soap to mix with water.
        </p>
      ) : (
        <p className="calc-tip">
          Water the plant first and feed on moist soil. When unsure, use half the label rate more often rather
          than a strong dose.
        </p>
      )}
    </div>
  );
}

// ---------- Pot volume ----------

function ShapeArt({ shape }: { shape: PotShape }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 48 40" width="48" height="40" aria-hidden="true">
      {shape === 'cylinder' && (
        <>
          <ellipse cx="24" cy="8" rx="14" ry="4" {...common} />
          <path d="M10 8v24a14 4 0 0 0 28 0V8" {...common} />
        </>
      )}
      {shape === 'tapered' && (
        <>
          <ellipse cx="24" cy="8" rx="16" ry="4" {...common} />
          <path d="M8 8l6 25a10 3 0 0 0 20 0l6-25" {...common} />
        </>
      )}
      {shape === 'cuboid' && <path d="M6 12l10-6h26v22l-10 6H6zM6 12h26v22M32 12l10-6" {...common} />}
      {shape === 'tapered-box' && (
        <path d="M5 10l9-5h29l-5 5H5l5 25h22l6-25M38 10l-6 25M43 5l-5 26-6 4" {...common} />
      )}
      {shape === 'bowl' && (
        <>
          <ellipse cx="24" cy="12" rx="18" ry="4" {...common} />
          <path d="M6 12a18 18 0 0 0 36 0" {...common} />
        </>
      )}
    </svg>
  );
}

function PotVolume({
  plant,
  plantField,
  onMix,
}: {
  plant?: PlantKindInfo;
  plantField: ReactNode;
  onMix: (litres: number) => void;
}) {
  const units = useUnits();
  const cm = (n: number) => formatLength(Math.round(n * 10) / 10, 'cm', units);
  const [shape, setShape] = useState<PotShape>('tapered');
  const [dims, setDims] = useState<PotDims>({});
  const info = POT_SHAPES.find((s) => s.id === shape)!;
  const needs = useMemo(() => (plant ? potNeeds(plant) : undefined), [plant]);
  const suggestion = needs && suggestPot(needs);
  const filled = info.fields.every((k) => dims[k] !== undefined);

  let volume: number | undefined,
    fill: number | undefined,
    error = '';
  if (filled)
    try {
      volume = shapeVolume(shape, dims);
      fill = fillLitres(shape, dims);
    } catch (e) {
      error = errorText(e);
    }
  const checks = needs && fill !== undefined ? checkPot(needs, fill, dims.height || 0, cm) : [];

  return (
    <div className="calc-body">
      {plantField}
      {needs && suggestion && (
        <div className="picked calc-needs">
          <div>
            <strong>
              {needs.name} needs at least {needs.minLitres} L of mix and {cm(needs.minDepth)} of depth.
            </strong>
            <p>
              Try a {suggestion.inches[0]} × {suggestion.inches[1]} in pot or grow bag
              {units === 'metric' &&
                ` (${Math.round(suggestion.diameter)} cm wide, ${Math.round(suggestion.height)} cm deep)`}
              , which takes about {litres(suggestion.litres)} of mix. Based on the {needs.basis}.
            </p>
          </div>
        </div>
      )}
      {needs && fill === undefined && checks.length === 0 && (needs.groundTree || needs.big) && (
        <Result tone="warn">
          {needs.groundTree
            ? `${needs.name} is normally a ground tree. In a pot it stays small and fruits less; choose a dwarf or grafted variety and the biggest container you can manage.`
            : `${needs.name} needs a big pot and keeps growing: plan to move it up a size every year or two.`}
        </Result>
      )}
      <div>
        <span className="field-label">Pot shape</span>
        <div className="shape-grid" role="group" aria-label="Pot shape">
          {POT_SHAPES.map((s) => (
            <button
              key={s.id}
              type="button"
              className="shape-tile"
              aria-pressed={shape === s.id}
              onClick={() => {
                setShape(s.id);
                setDims({});
              }}
            >
              <ShapeArt shape={s.id} />
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        <p className="field-hint calc-shape-hint">{info.hint} Measure inside the pot.</p>
      </div>
      <div className="calc-fields" key={shape}>
        {info.fields.map((k) => (
          <LengthField
            key={k}
            label={DIM_LABELS[k]}
            base="cm"
            onChange={(v) =>
              setDims((d) => ({ ...d, [k]: v === undefined || Number.isNaN(v) ? undefined : v }))
            }
          />
        ))}
      </div>
      {error && <Result tone="alert">{error}</Result>}
      {volume !== undefined && fill !== undefined && (
        <>
          <div className="calc-result calc-result-pair">
            <div>
              <span className="stat-label">Pot holds</span>
              <span className="calc-big">{litres(volume)}</span>
            </div>
            <div>
              <span className="stat-label">Mix to fill</span>
              <span className="calc-big">{litres(fill)}</span>
              <span className="muted">leaving about 2.5 cm at the top for watering</span>
            </div>
          </div>
          {checks.map((c) => (
            <Result key={c.text} tone={c.level}>
              {c.text}
            </Result>
          ))}
          <button className="btn calc-next" onClick={() => onMix(fill!)}>
            Work out the soil mix for {litres(fill)} <ArrowRight aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
}

// ---------- Soil mix ----------

function SoilMix({
  plant,
  plantField,
  total,
  setTotal,
}: {
  plant?: PlantKindInfo;
  plantField: ReactNode;
  total: string;
  setTotal: (v: string) => void;
}) {
  const suggested = recipeFor(plant);
  const [chosen, setChosen] = useState<string>();
  const [edits, setEdits] = useState<Record<string, string[]>>({});
  const recipe = RECIPES.find((r) => r.id === (chosen ?? suggested.id))!;
  const parts = edits[recipe.id] ?? recipe.parts.map(String);
  const sum = parts.reduce((a, p) => a + (num(p) || 0), 0);
  const t = num(total);
  const valid = Number.isFinite(t) && t > 0 && sum > 0 && parts.every((p) => p === '' || num(p) >= 0);

  return (
    <div className="calc-body">
      {plantField}
      <div>
        <span className="field-label">Recipe</span>
        <div className="chip-row calc-chips calc-wrap" role="group" aria-label="Recipe">
          {RECIPES.map((r) => (
            <button
              key={r.id}
              type="button"
              className="chip"
              aria-pressed={recipe.id === r.id}
              onClick={() => setChosen(r.id)}
            >
              {r.label}
              {r.id === suggested.id && plant ? ' · suggested' : ''}
            </button>
          ))}
        </div>
        <p className="field-hint calc-shape-hint">
          {plant && recipe.id === suggested.id ? `Suggested for ${plant.name}. ` : ''}
          {recipe.why}
        </p>
      </div>
      <NumberField
        label="Total mix needed"
        hint="Use the pot calculator to get this"
        value={total}
        onChange={setTotal}
        suffix="L"
      />
      <table className="calc-table">
        <thead>
          <tr>
            <th scope="col">Ingredient</th>
            <th scope="col">Parts</th>
            <th scope="col">Litres</th>
          </tr>
        </thead>
        <tbody>
          {MIX_PARTS.map((name, i) => (
            <tr key={name} className={num(parts[i]) ? undefined : 'muted'}>
              <th scope="row">{name}</th>
              <td>
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  aria-label={`${name}, parts`}
                  value={parts[i]}
                  onChange={(e) =>
                    setEdits((x) => ({
                      ...x,
                      [recipe.id]: parts.map((p, j) => (j === i ? e.target.value : p)),
                    }))
                  }
                />
              </td>
              <td className="calc-num">{valid ? litres(((num(parts[i]) || 0) * t) / sum) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {edits[recipe.id] && (
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setEdits(({ [recipe.id]: _, ...rest }) => rest)}
          style={{ justifySelf: 'start' }}
        >
          Reset to recipe
        </button>
      )}
      <p className="calc-tip">
        Measure with the same bucket or tub for every part. A 5 kg cocopeat block makes about 70 L once soaked
        and fluffed, so soak it before measuring.
      </p>
    </div>
  );
}

// ---------- Seeds ----------

function Seeds({ garden: g, save }: { garden: Garden; save: (g: Garden) => void }) {
  const [error, setError] = useState('');
  const n = (f: FormData, k: string) => Number(f.get(k));
  const seeds = g.products.filter((p) => p.category === 'Seeds' && p.unit === 'pieces' && !p.retiredOn);
  return (
    <div className="calc-body">
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <form
        className="calc-form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const f = new FormData(e.currentTarget);
            save(sow(g, String(f.get('seed')), n(f, 'count'), String(f.get('notes') || '')));
            e.currentTarget.reset();
            setError('');
          } catch (err) {
            setError(errorText(err));
          }
        }}
      >
        <div className="calc-fields">
          <label className="field">
            <span className="field-label">Seed stock</span>
            <select name="seed" required>
              <option value="">Select seed stock</option>
              {seeds.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.quantity})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Seeds sown</span>
            <input name="count" type="number" min="1" step="1" required inputMode="numeric" />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Sowing conditions</span>
          <textarea name="notes" placeholder="Tray, soil, soaked overnight…" />
        </label>
        <button className="btn" style={{ justifySelf: 'start' }}>
          Record sowing
        </button>
        <small>
          {seeds.length
            ? 'Seeds come from Inventory, counted in pieces.'
            : 'No seed stock yet. Add seeds in Inventory, counted in pieces.'}
        </small>
      </form>
      {(g.sowings || []).length > 0 && <h3>Sowings</h3>}
      {(g.sowings || []).map((s) => (
        <div key={s.id} className="calc-sowing">
          <div>
            <strong>{g.products.find((p) => p.id === s.productId)?.name || 'Seeds'}</strong>
            <p className="muted">
              {s.date} · {s.germinated}/{s.sown} came up ({((100 * s.germinated) / s.sown).toFixed(1)}%)
            </p>
            {s.notes && <p>{s.notes}</p>}
          </div>
          <form
            className="calc-inline"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                save(germinate(g, s.id, n(new FormData(e.currentTarget), 'count')));
                setError('');
              } catch (err) {
                setError(errorText(err));
              }
            }}
          >
            <input
              name="count"
              type="number"
              min="0"
              max={s.sown}
              step="1"
              defaultValue={s.germinated}
              required
              aria-label="Seeds that came up"
            />
            <button className="btn btn-quiet btn-sm">Update</button>
          </form>
        </div>
      ))}
    </div>
  );
}
