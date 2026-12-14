import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { ACTIVITIES, activityIcon, actClass } from '../ui/icons';
import { Plus, X } from 'lucide-react';
import { recordCareMix, today, errorText, type Garden } from '../model';
import { compatibleUnits, convert, isDurable } from '../inventory';
import { PlantPicker } from '../ui/PlantPicker';

type Line = { productId: string; dose: string; unit: string };

export type CareRequest = { plantIds: string[]; activity: string; productId?: string };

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
    <Dialog open={!!request} title="Log care" onClose={onClose}>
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
  const live = g.plants.filter((p) => !p.diedOn);
  const [ids, setIds] = useState<string[]>(request.plantIds);
  const [activity, setActivity] = useState(request.activity);
  const [lines, setLines] = useState<Line[]>(() => [
    { productId: request.productId || '', dose: '', unit: productUnit(g, request.productId) },
    ...(request.productId && ['Fertilize', 'Spray'].includes(request.activity)
      ? [{ productId: '', dose: '', unit: '' }]
      : []),
  ]);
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
              if (l.dose.trim() === '') throw Error(`Enter the amount of ${p.name} per plant`);
              return {
                productId: p.id,
                quantity: convert(Number(l.dose), unit, p.unit),
                label: `${p.name} ${l.dose} ${unit}`,
              };
            });
          save(
            recordCareMix(
              g,
              ids,
              activity,
              String(f.get('notes') || '').trim(),
              items,
              String(f.get('date')),
            ),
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
          <input name="date" type="date" defaultValue={today()} max={today()} required />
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
                          {x.name} ({+x.quantity.toFixed(3)} {x.unit} left)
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
                        aria-label={`Amount of ${p.name} per plant`}
                        placeholder="Per plant"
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
          <textarea name="notes" maxLength={2000} />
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
        <button disabled={!ids.length}>Save to journal</button>
      </div>
    </form>
  );
}

const productUnit = (g: Garden, id?: string) => g.products.find((p) => p.id === id)?.unit || '';
