import { useState } from 'react';
import { SearchInput } from './ui/SearchInput';
import { Tools } from './Tools';
import { type Garden, uid, today, errorText } from './model';
import { addProduct, purchase, totals } from './inventory';
const categories = ['Fertilizers', 'Pesticides', 'Soil', 'Seeds', 'Equipment', 'Plants', 'Pots', 'Other'];
const units = ['g', 'kg', 'ml', 'L', 'pieces'];
const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
export function Inventory({ garden: g, save }: { garden: Garden; save: (g: Garden) => void }) {
  const [error, E] = useState(''),
    [tab, T] = useState('Stock'),
    [query, Q] = useState('');
  const submit = (fn: (f: FormData) => Garden) => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      save(fn(new FormData(e.currentTarget)));
      e.currentTarget.reset();
      E('');
    } catch (err) {
      E(errorText(err));
    }
  };
  const v = (f: FormData, k: string) => String(f.get(k) || '').trim();
  const category = (
    <select name="category" aria-label="Category">
      {categories.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
  const unit = (
    <select name="unit" aria-label="Unit">
      {units.map((u) => (
        <option key={u}>{u}</option>
      ))}
    </select>
  );
  const plant = (
    <select name="plant" aria-label="Plant">
      <option value="">Shared / unallocated</option>
      {g.plants.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
  return (
    <section>
      <div className="metrics">
        <article>
          <small>Total invested</small>
          <h2>{money(g.expenses.reduce((s, e) => s + e.amount, 0))}</h2>
        </article>
        <article>
          <small>Products</small>
          <h2>{g.products.length}</h2>
        </article>
        <article>
          <small>Low stock</small>
          <h2>{g.products.filter((p) => p.quantity <= (p.lowStock ?? 0)).length}</h2>
        </article>
        <article>
          <small>Expired</small>
          <h2>{g.products.filter((p) => p.expiry && p.expiry < today()).length}</h2>
        </article>
      </div>
      <div className="plant-toolbar">
        {['Stock', 'Purchases', 'Expenses', 'Consumption', 'Tools'].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => T(t)}>
            {t}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {tab === 'Stock' && (
        <>
          <form
            onSubmit={submit((f) =>
              addProduct(g, {
                id: uid(),
                name: v(f, 'name'),
                category: v(f, 'category'),
                unit: v(f, 'unit'),
                quantity: Number(f.get('quantity')),
                lowStock: Number(f.get('low')),
                expiry: v(f, 'expiry'),
              }),
            )}
          >
            <h3>Register product / opening balance</h3>
            <input name="name" required aria-label="Product name" placeholder="Product name" />
            {category}
            {unit}
            <label>
              Existing stock
              <input name="quantity" type="number" min="0" step="any" defaultValue="0" required />
            </label>
            <label>
              Low stock threshold
              <input name="low" type="number" min="0" step="any" defaultValue="0" />
            </label>
            <label>
              Expiry (optional)
              <input name="expiry" type="date" />
            </label>
            <button>Add product</button>
            <small>
              Opening stock does not create an expense. Record historical expenditure separately if needed.
            </small>
          </form>
          <SearchInput className="list-search">
            <input
              type="search"
              aria-label="Search inventory"
              placeholder="Search inventory"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
          </SearchInput>
          {!g.products.some((p) => p.name.toLowerCase().includes(query.toLowerCase())) && (
            <p className="muted list-empty">
              {query.trim() ? (
                <>
                  <strong>No products found for “{query.trim()}”</strong>
                  Try a different name or clear the search.
                </>
              ) : (
                <>
                  <strong>No products yet</strong>
                  Add your fertilizers, sprays, seeds and soil with the form above to track stock.
                </>
              )}
            </p>
          )}
          {g.products
            .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
            .map((p) => (
              <article key={p.id}>
                <h3>{p.name}</h3>
                <p>
                  {p.category || 'Other'} · {p.quantity.toLocaleString('en-IN', { maximumFractionDigits: 4 })}{' '}
                  {p.unit}
                </p>
                {p.quantity <= (p.lowStock ?? 0) && <p>Low stock</p>}
                {p.expiry && (
                  <p>
                    Expiry: {p.expiry} {p.expiry < today() ? '· Expired' : ''}
                  </p>
                )}
              </article>
            ))}
        </>
      )}
      {tab === 'Purchases' && (
        <>
          <form
            onSubmit={submit((f) =>
              purchase(
                g,
                v(f, 'product'),
                Number(f.get('quantity')),
                v(f, 'unit'),
                Number(f.get('amount')),
                v(f, 'plant') || undefined,
              ),
            )}
          >
            <h3>Purchase / replenish stock</h3>
            <select name="product" required aria-label="Product">
              <option value="">Select product</option>
              {g.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.unit})
                </option>
              ))}
            </select>
            <input
              name="quantity"
              type="number"
              min=".000001"
              step="any"
              required
              aria-label="Purchased quantity"
              placeholder="Purchased quantity"
            />
            {unit}
            <input
              name="amount"
              type="number"
              min="0"
              step=".01"
              required
              aria-label="Total cost ₹"
              placeholder="Total cost ₹"
            />
            {plant}
            <button>Record purchase</button>
          </form>
          {!g.expenses.some((e) => e.productId) && (
            <p className="muted">No purchases recorded yet. Record one with the form above.</p>
          )}
          {g.expenses
            .filter((e) => e.productId)
            .slice()
            .reverse()
            .map((e) => (
              <article key={e.id}>
                {e.date} · {e.description} · {e.quantity} {g.products.find((p) => p.id === e.productId)?.unit}{' '}
                · {money(e.amount)}
              </article>
            ))}
        </>
      )}
      {tab === 'Expenses' && (
        <>
          <form
            onSubmit={submit((f) => {
              const amount = Number(f.get('amount'));
              if (!Number.isFinite(amount) || amount < 0 || !v(f, 'description'))
                throw Error('Invalid expense');
              return {
                ...g,
                expenses: [
                  ...g.expenses,
                  {
                    id: uid(),
                    description: v(f, 'description'),
                    category: v(f, 'category'),
                    amount,
                    date: today(),
                    plantId: v(f, 'plant') || undefined,
                  },
                ],
              };
            })}
          >
            <h3>Record standalone expense</h3>
            <input name="description" required aria-label="Description" placeholder="Description" />
            {category}
            <input
              name="amount"
              type="number"
              min="0"
              step=".01"
              required
              aria-label="Amount ₹"
              placeholder="Amount ₹"
            />
            {plant}
            <button>Save expense</button>
          </form>
          {(['category', 'month', 'plant'] as const).map((k) => (
            <article key={k}>
              <h3>Spending by {k}</h3>
              {!totals(g, k).length && <p className="muted">No spending recorded yet.</p>}
              {totals(g, k).map((a) => (
                <p key={a.label}>
                  {k === 'plant' ? g.plants.find((p) => p.id === a.label)?.name || a.label : a.label} ·{' '}
                  {money(a.amount)}
                </p>
              ))}
            </article>
          ))}
          {g.expenses
            .slice()
            .reverse()
            .map((e) => (
              <article key={e.id}>
                {e.date} · {e.description} · {money(e.amount)}
              </article>
            ))}
        </>
      )}
      {tab === 'Consumption' && (
        <>
          {!(g.stock || []).length && (
            <p className="muted list-empty">
              <strong>No stock used yet</strong>
              When you log care with a product, or buy more, the change in stock shows here.
            </p>
          )}
          {(g.stock || [])
            .slice()
            .reverse()
            .map((s) => (
              <article key={s.id}>
                {s.date} · {g.products.find((p) => p.id === s.productId)?.name} · {s.delta > 0 ? '+' : ''}
                {s.delta} {s.unit} · {s.reason}
              </article>
            ))}
          <small>Ledger includes movements recorded since V0.5; earlier care remains in plant history.</small>
        </>
      )}
      {tab === 'Tools' && <Tools garden={g} save={save} />}
    </section>
  );
}
