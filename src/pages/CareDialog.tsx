import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { ACTIVITIES, activityIcon, actClass } from '../ui/icons';
import { Plus, X } from 'lucide-react';
import {
  amount,
  careBatches,
  editCareBatch,
  recordCareMix,
  splitByPot,
  today,
  errorText,
  DEFAULT_POT_CM,
  type Garden,
} from '../model';
import { compatibleUnits, convert, isDurable } from '../inventory';
import { PlantPicker } from '../ui/PlantPicker';
import { useUnits } from '../ui/LengthField';
import { formatLength } from '../units';

type Line = { productId: string; dose: string; unit: string };

/** `batchKey` opens an existing log (a journal entry) for editing. */
export type CareRequest = { plantIds: string[]; activity: string; productId?: string; batchKey?: string };

/** Log a care activity for one or more plants, with optional product use from inventory. */
export function CareDialog({
  garden: g,
  request,
  onClose,
  save,
}: {
  garden: Garden;
  request: CareRequest | null;
  onClose: () => void;
  save: (g: Garden) => void;
}) {
  return (
    <Dialog open={!!request} title={request?.batchKey ? 'Edit care log' : 'Log care'} onClose={onClose}>
      {request && (
        <CareForm key={JSON.stringify(request)} garden={g} request={request} onDone={onClose} save={save} />
      )}
    </Dialog>
  );
}

function CareForm({
  garden: g,
  request,
  onDone,
  save,
}: {
  garden: Garden;
  request: CareRequest;
  onDone: () => void;
  save: (g: Garden) => void;
}) {
  const editing = request.batchKey ? careBatches(g).find((b) => b.key === request.batchKey) : undefined;
  const live = g.plants.filter((p) => !p.diedOn || editing?.plantIds.includes(p.id));
  const [ids, setIds] = useState<string[]>(editing?.plantIds ?? request.plantIds);
  const [activity, setActivity] = useState(editing?.activity ?? request.activity);
  const [lines, setLines] = useState<Line[]>(() =>
    editing
      ? [
          ...editing.products.map((p) => ({ productId: p.productId, dose: amount(p.total), unit: p.unit })),
          ...(['Fertilize', 'Spray'].includes(editing.activity) || !editing.products.length
            ? [{ productId: '', dose: '', unit: '' }]
            : []),
        ]
      : [
          { productId: request.productId || '', dose: '', unit: productUnit(g, request.productId) },
          ...(request.productId && ['Fertilize', 'Spray'].includes(request.activity)
            ? [{ productId: '', dose: '', unit: '' }]
            : []),
        ],
  );
  const [error, setError] = useState('');
  const products = g.products.filter(
    (p) =>
      !p.retiredOn &&
      (activity === 'Fertilize'
        ? p.category !== 'Pesticides' && p.category !== 'Seeds' && !isDurable(p)
        : activity === 'Spray'
          ? p.category !== 'Seeds' && !isDurable(p)
          : true),
  );
  const showProduct = activity === 'Fertilize' || activity === 'Spray' || activity === 'Repot';
  // Feeds and sprays are often mixed: choosing a product opens another empty slot below it.
  const canCombine = activity === 'Fertilize' || activity === 'Spray';
  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((all) => {
      const next = all.map((l, j) => (j === i ? { ...l, ...patch } : l));
      if (canCombine && next.at(-1)!.productId && next.length < products.length)
        next.push({ productId: '', dose: '', unit: '' });
      return next;
    });
  const removeLine = (i: number) =>
    setLines((all) => {
      const next = all.filter((_, j) => j !== i);
      return next.length && !next.at(-1)!.productId ? next : [...next, { productId: '', dose: '', unit: '' }];
    });
  const chosen = canCombine ? lines : lines.slice(0, 1);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const items = (showProduct ? chosen : [])
            .filter((l) => l.productId)
            .map((l) => {
              const p = g.products.find((x) => x.id === l.productId)!;
              const unit = l.unit || p.unit;
              if (l.dose.trim() === '') throw Error(`Enter how much ${p.name} you used in total`);
              const total = Number(l.dose);
              if (!(total > 0)) throw Error(`Enter how much ${p.name} you used in total`);
              return {
                productId: p.id,
                // The total is shared among the plants by pot size.
                quantity: splitByPot(g, ids, convert(total, unit, p.unit)),
              };
            });
          const notes = String(f.get('notes') || '').trim();
          const date = String(f.get('date'));
          save(
            editing
              ? editCareBatch(g, editing.key, ids, activity, notes, items, date)
              : recordCareMix(g, ids, activity, notes, items, date),
          );
          onDone();
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <div className="dialog-body">
        <fieldset className="care-actions" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="sr-only">Activity</legend>
          {ACTIVITIES.map((a) => {
            const Icon = activityIcon[a];
            return (
              <button
                type="button"
                key={a}
                className={`care-btn ${actClass(a)}`}
                aria-pressed={activity === a}
                style={activity === a ? { outline: '2px solid currentColor', outlineOffset: 2 } : undefined}
                onClick={() => setActivity(a)}
              >
                <Icon aria-hidden="true" />
                {a}
              </button>
            );
          })}
        </fieldset>
        {live.length > 1 || !ids.length ? (
          <PlantPicker garden={g} plants={live} value={ids} onChange={setIds} />
        ) : (
          <p className="muted">For {live.find((p) => p.id === ids[0])?.name}</p>
        )}
        <label className="field">
          Date
          <input name="date" type="date" defaultValue={editing?.date ?? today()} max={today()} required />
        </label>
        {showProduct && (
          <div className="care-products">
            <span className="field-label">
              {canCombine && chosen.length > 1 ? 'Products' : 'Product'}{' '}
              {activity === 'Fertilize' ? '' : <small>optional</small>}
            </span>
            {chosen.map((l, i) => {
              const p = g.products.find((x) => x.id === l.productId);
              const taken = new Set(chosen.filter((_, j) => j !== i).map((x) => x.productId));
              return (
                <div className="care-product" key={i}>
                  <select
                    aria-label={i ? `Product ${i + 1}` : 'Product'}
                    value={l.productId}
                    onChange={(e) =>
                      setLine(i, { productId: e.target.value, unit: productUnit(g, e.target.value) })
                    }
                    required={activity === 'Fertilize' && i === 0}
                  >
                    <option value="">
                      {i ? 'Add another (optional)' : activity === 'Fertilize' ? 'Choose fertilizer' : 'None'}
                    </option>
                    {products
                      .filter((x) => !taken.has(x.id))
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name} ({amount(x.quantity)} {x.unit} left)
                        </option>
                      ))}
                  </select>
                  {p && (
                    <div className="care-dose">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        aria-label={`Total ${p.name} used`}
                        placeholder={ids.length > 1 ? 'Total used' : 'Amount used'}
                        value={l.dose}
                        onChange={(e) => setLine(i, { dose: e.target.value })}
                        required
                      />
                      <select
                        aria-label={`Unit for ${p.name}`}
                        value={l.unit || p.unit}
                        onChange={(e) => setLine(i, { unit: e.target.value })}
                      >
                        {compatibleUnits(p.unit).map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                      {canCombine && (
                        <button
                          type="button"
                          className="btn-ghost icon-btn"
                          aria-label={`Remove ${p.name}`}
                          onClick={() => removeLine(i)}
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  )}
                  {p && ids.length > 1 && Number(l.dose) > 0 && (
                    <SplitPreview garden={g} ids={ids} total={Number(l.dose)} unit={l.unit || p.unit} />
                  )}
                </div>
              );
            })}
            {canCombine && chosen.filter((l) => l.productId).length > 1 && (
              <p className="field-hint">
                <Plus size={13} aria-hidden="true" /> Logged as one combined{' '}
                {activity === 'Spray' ? 'spray' : 'feed'}; each product’s stock goes down by its own amount.
              </p>
            )}
          </div>
        )}
        {showProduct && activity === 'Fertilize' && !products.length && (
          <p className="banner">Add a fertilizer in Inventory first, so its stock can be tracked.</p>
        )}
        <label className="field">
          Notes <small>(dilution, method, what you saw)</small>
          <textarea name="notes" maxLength={2000} defaultValue={editing?.notes} />
        </label>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-quiet" onClick={onDone}>
          Cancel
        </button>
        <button disabled={!ids.length}>{editing ? 'Save changes' : 'Save to journal'}</button>
      </div>
    </form>
  );
}

const productUnit = (g: Garden, id?: string) => g.products.find((p) => p.id === id)?.unit || '';

/** How a total is shared out: plants grouped by pot size, with each plant's amount. */
function SplitPreview({
  garden: g,
  ids,
  total,
  unit,
}: {
  garden: Garden;
  ids: string[];
  total: number;
  unit: string;
}) {
  const units = useUnits();
  const share = splitByPot(g, ids, total);
  const groups = new Map<string, { n: number; each: number; size: number }>();
  for (const id of ids) {
    const d = g.plants.find((p) => p.id === id)?.potDiameter;
    const label = d ? `${formatLength(d, 'cm', units)} pot` : 'No pot size';
    const cur = groups.get(label);
    groups.set(label, { n: (cur?.n ?? 0) + 1, each: share[id], size: d || DEFAULT_POT_CM });
  }
  const show = (q: number) => `${amount(q)} ${unit}`;
  const rows = [...groups].sort((a, b) => b[1].size - a[1].size);
  return (
    <div className="care-split" aria-live="polite">
      <span>Split by pot size</span>
      <ul>
        {rows.map(([label, r]) => (
          <li key={label}>
            <span>
              {label}
              {r.n > 1 && <small> × {r.n}</small>}
            </span>
            <span>{show(r.each)} each</span>
          </li>
        ))}
      </ul>
      {groups.has('No pot size') && (
        <small>Plants with no pot size count as {formatLength(DEFAULT_POT_CM, 'cm', units)}.</small>
      )}
    </div>
  );
}
