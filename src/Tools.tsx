import { useState } from 'react';
import { type Garden, errorText } from './model';
import { sow, germinate, dilution, potVolume, soilMix } from './garden-tools';
import { LengthField } from './ui/LengthField';
export function Tools({ garden: g, save }: { garden: Garden; save: (g: Garden) => void }) {
  const [error, E] = useState(''),
    [result, R] = useState<Record<string, string>>({});
  const calc = (key: string, fn: (f: FormData) => string) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      R((a) => ({ ...a, [key]: fn(new FormData(e.currentTarget)) }));
      E('');
    } catch (err) {
      R((a) => ({ ...a, [key]: '' }));
      E(errorText(err));
    }
  };
  const n = (f: FormData, k: string) => Number(f.get(k));
  return (
    <section>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <form
        onSubmit={calc(
          'dilution',
          (f) => dilution(n(f, 'rate'), n(f, 'water')).toFixed(2) + ' ' + f.get('unit'),
        )}
      >
        <h3>Fertilizer dilution calculator</h3>
        <p>Use the product label rate, not a guessed dosage.</p>
        <input
          name="rate"
          type="number"
          step="any"
          required
          aria-label="Label amount per litre"
          placeholder="Label amount per litre"
        />
        <select name="unit" aria-label="Unit">
          <option>g</option>
          <option>ml</option>
        </select>
        <input
          name="water"
          type="number"
          step="any"
          required
          aria-label="Water (L)"
          placeholder="Water (L)"
        />
        <button>Calculate</button>
        <output>{result.dilution}</output>
      </form>
      <form
        onSubmit={calc(
          'pot',
          (f) => potVolume(n(f, 'top'), n(f, 'bottom'), n(f, 'height')).toFixed(2) + ' L',
        )}
      >
        <h3>Round tapered pot volume</h3>
        <div className="field-row">
          <LengthField label="Top, inside diameter" base="cm" name="top" required plainLabel />
          <LengthField label="Bottom, inside diameter" base="cm" name="bottom" required plainLabel />
          <LengthField label="Inside height" base="cm" name="height" required plainLabel />
        </div>
        <button>Calculate</button>
        <output>{result.pot}</output>
      </form>
      <form
        onSubmit={calc('soil', (f) =>
          soilMix(
            n(f, 'volume'),
            ['soil', 'compost', 'aeration'].map((k) => n(f, k)),
          )
            .map((v, i) => ['Soil', 'Compost', 'Aeration'][i] + ': ' + v.toFixed(2) + ' L')
            .join(' · '),
        )}
      >
        <h3>Soil mixture calculator</h3>
        <input
          name="volume"
          type="number"
          step="any"
          required
          aria-label="Total litres"
          placeholder="Total litres"
        />
        {['soil', 'compost', 'aeration'].map((k) => (
          <input
            key={k}
            name={k}
            type="number"
            min="0"
            step="any"
            required
            aria-label={k + ' ratio parts'}
            placeholder={k + ' ratio parts'}
          />
        ))}
        <button>Calculate</button>
        <output>{result.soil}</output>
      </form>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const f = new FormData(e.currentTarget);
            save(sow(g, String(f.get('seed')), n(f, 'count'), String(f.get('notes') || '')));
            e.currentTarget.reset();
            E('');
          } catch (err) {
            E(errorText(err));
          }
        }}
      >
        <h3>Seed sowing journal</h3>
        <select name="seed" required aria-label="Seed stock">
          <option value="">Select seed stock</option>
          {g.products
            .filter((p) => p.category === 'Seeds' && p.unit === 'pieces' && !p.retiredOn)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.quantity})
              </option>
            ))}
        </select>
        <input
          name="count"
          type="number"
          min="1"
          step="1"
          required
          aria-label="Seeds sown"
          placeholder="Seeds sown"
        />
        <textarea name="notes" aria-label="Sowing conditions" placeholder="Sowing conditions" />
        <button>Record sowing</button>
        <small>Add seeds in Inventory, counted in pieces.</small>
      </form>
      {(g.sowings || []).map((s) => (
        <article key={s.id}>
          <h3>{g.products.find((p) => p.id === s.productId)?.name}</h3>
          <p>
            {s.date} · {s.germinated}/{s.sown} germinated ({((100 * s.germinated) / s.sown).toFixed(1)}%)
          </p>
          <p>{s.notes}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              try {
                save(germinate(g, s.id, n(new FormData(e.currentTarget), 'count')));
                E('');
              } catch (err) {
                E(errorText(err));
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
            />
            <button>Update germination</button>
          </form>
        </article>
      ))}
      <article>
        <h3>Plant care reference</h3>
        <p>
          Check soil moisture and drainage before watering. Record measured pH rather than guessing from
          leaves. For citrus, inspect new growth and leaf colour; for fruiting trees, record flowering and
          harvest separately. Verify fertilizer and pesticide label directions before use. Species-specific
          diagnosis and dosage guides are not yet validated.
        </p>
      </article>
    </section>
  );
}
