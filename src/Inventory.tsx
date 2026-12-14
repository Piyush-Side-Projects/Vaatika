import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { SearchInput } from './ui/SearchInput';
import { Dialog } from './ui/Dialog';
import { longDate } from './ui/format';
import { Tools } from './Tools';
import { type Garden, type Product, uid, today, errorText } from './model';
import { addProduct, deleteProduct, productUsage, purchase, totals, updateProduct } from './inventory';
const categories = ['Fertilizers', 'Pesticides', 'Soil', 'Seeds', 'Equipment', 'Plants', 'Pots', 'Other'];
const units = ['g', 'kg', 'ml', 'L', 'pieces'];
const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);
export function Inventory({ garden: g, save }: { garden: Garden; save: (g: Garden) => void }) {
  const [error, E] = useState(''),
    [tab, T] = useState('Stock'),
    [query, Q] = useState(''),
    [editing, setEditing] = useState<Product | null>(null),
    [deleting, setDeleting] = useState<Product | null>(null);
  const shown = g.products.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));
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
    <select name="category">
      {categories.map((c) => (
        <option key={c}>{c}</option>
      ))}
    </select>
  );
  const unit = (
    <select name="unit">
      {units.map((u) => (
        <option key={u}>{u}</option>
      ))}
    </select>
  );
  const plant = (
    <select name="plant">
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
            className="product-form"
            onSubmit={submit((f) => addProduct(g, { id: uid(), ...readProduct(f) }))}
          >
            <h3>Register product / opening balance</h3>
            <ProductFields />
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
          {!shown.length && (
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
          <div className="product-list">
            {shown.map((p) => {
              const low = p.quantity <= (p.lowStock ?? 0);
              const expired = !!p.expiry && p.expiry < today();
              return (
                <article key={p.id} className="product-row">
                  <div className="product-main">
                    <h3>{p.name}</h3>
                    <p>
                      {p.category || 'Other'} ·{' '}
                      <strong>
                        {p.quantity.toLocaleString('en-IN', { maximumFractionDigits: 4 })} {p.unit}
                      </strong>{' '}
                      in stock
                      {p.expiry ? ` · ${expired ? 'Expired' : 'Expires'} ${longDate(p.expiry)}` : ''}
                    </p>
                    {(low || expired) && (
                      <p className="product-badges">
                        {low && <span className="badge tone-caution">Low stock</span>}
                        {expired && <span className="badge tone-alert">Expired</span>}
                      </p>
                    )}
                  </div>
                  <div className="row-actions">
                    <button
                      className="btn-quiet icon-btn"
                      aria-label={`Edit ${p.name}`}
                      title="Edit"
                      onClick={() => setEditing(p)}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      className="btn-quiet icon-btn danger"
                      aria-label={`Delete ${p.name}`}
                      title="Delete"
                      onClick={() => setDeleting(p)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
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
            <label>
              Product
              <select name="product" required>
                <option value="">Select product</option>
                {g.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantity bought
              <input name="quantity" type="number" min=".000001" step="any" inputMode="decimal" required />
            </label>
            <label>
              Unit
              {unit}
            </label>
            <label>
              Total cost (₹)
              <input name="amount" type="number" min="0" step=".01" inputMode="decimal" required />
            </label>
            <label>
              For plant
              {plant}
            </label>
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
            <label>
              Description
              <input name="description" required maxLength={200} />
            </label>
            <label>
              Category
              {category}
            </label>
            <label>
              Amount (₹)
              <input name="amount" type="number" min="0" step=".01" inputMode="decimal" required />
            </label>
            <label>
              For plant
              {plant}
            </label>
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
      <Dialog open={!!editing} title={`Edit ${editing?.name ?? 'product'}`} onClose={() => setEditing(null)}>
        {editing && (
          <EditProduct
            key={editing.id}
            product={editing}
            onCancel={() => setEditing(null)}
            onSave={(p) => {
              save(updateProduct(g, p));
              setEditing(null);
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? 'product'}?`}
        onClose={() => setDeleting(null)}
      >
        {deleting && (
          <>
            <div className="dialog-body">
              <p>
                <strong>{deleting.name}</strong> and its stock ledger will be removed. This cannot be undone.
              </p>
              <DeleteEffects garden={g} id={deleting.id} />
            </div>
            <div className="dialog-foot">
              <button type="button" className="btn-quiet" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  save(deleteProduct(g, deleting.id));
                  setDeleting(null);
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Delete product
              </button>
            </div>
          </>
        )}
      </Dialog>
    </section>
  );
}

const field = (f: FormData, k: string) => String(f.get(k) || '').trim();

/** Product details from a form that uses ProductFields. */
function readProduct(f: FormData): Omit<Product, 'id'> {
  return {
    name: field(f, 'name'),
    category: field(f, 'category'),
    unit: field(f, 'unit'),
    quantity: Number(f.get('quantity')),
    lowStock: Number(f.get('low') || 0),
    expiry: field(f, 'expiry') || undefined,
  };
}

/** The labelled fields of a product, shared by the register form and the edit dialog. */
function ProductFields({ product, labelClass }: { product?: Product; labelClass?: string }) {
  const label = (text: string, input: React.ReactNode, hint?: string) => (
    <label className={labelClass}>
      {labelClass ? (
        <span className="field-label">
          {text}
          {hint && <small>{hint}</small>}
        </span>
      ) : (
        <span>
          {text}
          {hint && <small> {hint}</small>}
        </span>
      )}
      {input}
    </label>
  );
  return (
    <>
      {label(
        'Product name',
        <input
          name="name"
          required
          maxLength={120}
          defaultValue={product?.name}
          placeholder="e.g. Vermicompost"
        />,
      )}
      {label(
        'Category',
        <select name="category" defaultValue={product?.category || 'Fertilizers'}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>,
      )}
      {label(
        'Unit',
        <select name="unit" defaultValue={product?.unit || 'g'}>
          {units.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>,
      )}
      {label(
        product ? 'In stock' : 'Opening stock',
        <input
          name="quantity"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          defaultValue={product ? +product.quantity.toFixed(4) : 0}
          required
        />,
      )}
      {label(
        'Low stock alert at',
        <input
          name="low"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          defaultValue={product?.lowStock ?? 0}
        />,
      )}
      {label('Expiry', <input name="expiry" type="date" defaultValue={product?.expiry} />, 'optional')}
    </>
  );
}

function EditProduct({
  product,
  onSave,
  onCancel,
}: {
  product: Product;
  onSave: (p: Product) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave({ ...product, ...readProduct(new FormData(e.currentTarget)) });
        } catch (err) {
          setError(errorText(err));
        }
      }}
    >
      <div className="dialog-body">
        <div className="field-grid">
          <ProductFields product={product} labelClass="field" />
        </div>
        <p className="muted" style={{ fontSize: 14 }}>
          Changing the stock figure records a stock correction in the Consumption ledger. It does not add an
          expense.
        </p>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-foot">
        <button type="button" className="btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button>Save changes</button>
      </div>
    </form>
  );
}

function DeleteEffects({ garden, id }: { garden: Garden; id: string }) {
  const u = productUsage(garden, id);
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
  const lines = [
    u.purchases && `${n(u.purchases, 'purchase')} stay in your expenses.`,
    u.care && `${n(u.care, 'care record')} stay in the journal, with the product name kept in the note.`,
    u.rules && `${n(u.rules, 'care reminder')} that use it will be removed.`,
    u.sowings && `${n(u.sowings, 'sowing record')} for it will be removed.`,
  ].filter(Boolean);
  if (!lines.length) return <p className="muted">It is not used in any purchase, care record or reminder.</p>;
  return (
    <ul className="muted effects">
      {lines.map((l) => (
        <li key={l as string}>{l}</li>
      ))}
    </ul>
  );
}
