import { useState } from 'react';
import { Dialog } from '../ui/Dialog';
import { ACTIVITIES, activityIcon, actClass } from '../ui/icons';
import { recordCare, today, errorText, type Garden } from '../model';
import { convert } from '../inventory';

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
  const live = g.plants.filter((p) => !p.archived);
  const [ids, setIds] = useState<string[]>(request.plantIds);
  const [activity, setActivity] = useState(request.activity);
  const [productId, setProductId] = useState(request.productId || '');
  const [error, setError] = useState('');
  const product = g.products.find((p) => p.id === productId);
  const products = g.products.filter((p) =>
    activity === 'Fertilize'
      ? p.category !== 'Pesticides' && p.category !== 'Seeds'
      : activity === 'Spray'
        ? p.category !== 'Seeds'
        : true,
  );
  const showProduct = activity === 'Fertilize' || activity === 'Spray' || activity === 'Repot';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          const dose = String(f.get('dose') || '').trim();
          const unit = String(f.get('unit') || product?.unit || '');
          const qty = productId ? convert(Number(dose), unit, product!.unit) : undefined;
          save(
            recordCare(
              g,
              ids,
              activity,
              String(f.get('notes') || '').trim(),
              productId || undefined,
              qty,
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
          <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
            <legend className="field" style={{ marginBottom: 8 }}>
              Plants ({ids.length} selected)
            </legend>
            <div className="toolbar" style={{ margin: 0 }}>
              {live.map((p) => (
                <label key={p.id} className="check badge" style={{ padding: '6px 12px' }}>
                  <input
                    type="checkbox"
                    checked={ids.includes(p.id)}
                    onChange={(e) =>
                      setIds(e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id))
                    }
                  />
                  {p.name}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="muted">For {live.find((p) => p.id === ids[0])?.name}</p>
        )}
        <div className="field-row">
          <label className="field">
            Date
            <input name="date" type="date" defaultValue={today()} max={today()} required />
          </label>
          {showProduct && (
            <label className="field">
              Product {activity === 'Fertilize' ? '' : <small>(optional)</small>}
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                required={activity === 'Fertilize'}
              >
                <option value="">{activity === 'Fertilize' ? 'Choose fertilizer' : 'None'}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({+p.quantity.toFixed(3)} {p.unit} left)
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {showProduct && activity === 'Fertilize' && !products.length && (
          <p className="banner">Add a fertilizer under Inventory first, so its stock can be tracked.</p>
        )}
        {product && (
          <div className="field-row">
            <label className="field">
              Amount per plant
              <input name="dose" type="number" min="0" step="any" required inputMode="decimal" />
            </label>
            <label className="field">
              Unit
              <select name="unit" defaultValue={product.unit}>
                {['g', 'kg', 'ml', 'L', 'pieces'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
          </div>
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
