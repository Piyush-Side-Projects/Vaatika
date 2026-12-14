import { useMemo, useState, type ReactNode } from 'react';
import {
  ChevronRight,
  PackageMinus,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Wrench,
} from 'lucide-react';
import { SearchInput } from './ui/SearchInput';
import { Dialog } from './ui/Dialog';
import { longDate, shortDate } from './ui/format';
import { type Garden, type Product, type RetireReason, today, errorText } from './model';
import {
  CATEGORIES,
  RETIRE_REASONS,
  UNITS,
  compatibleUnits,
  deleteExpense,
  deleteProduct,
  history,
  isActive,
  isDurable,
  matchItem,
  productUsage,
  recordEntry,
  restoreItem,
  retireItem,
  spending,
  updateProduct,
  useItem,
  type EntryMode,
  type HistoryEntry,
} from './inventory';

const money = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
const qty = (n: number, unit?: string) =>
  `${n.toLocaleString('en-IN', { maximumFractionDigits: 3 })}${unit ? ' ' + (unit === 'pieces' && n === 1 ? 'piece' : unit) : ''}`;
const field = (f: FormData, k: string) => String(f.get(k) || '').trim();
const optionalNumber = (f: FormData, k: string) => (field(f, k) === '' ? undefined : Number(f.get(k)));
const RETIRED_LABEL: Record<RetireReason, string> = {
  Broken: 'Broken',
  Lost: 'Lost',
  Discarded: 'Thrown away',
};

type Sheet =
  | { kind: 'add'; productId?: string }
  | { kind: 'item'; id: string }
  | { kind: 'use'; id: string }
  | { kind: 'retire'; id: string }
  | { kind: 'edit'; id: string }
  | { kind: 'delete'; id: string }
  | { kind: 'entry'; entry: HistoryEntry };

export function Inventory({ garden: g, save }: { garden: Garden; save: (g: Garden) => void }) {
  const [tab, setTab] = useState<'items' | 'history'>('items');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = () => setSheet(null);
  // A dialog that closes because another one is opening must not clear the new one.
  const closeIf = (kind: Sheet['kind']) => () => setSheet((s) => (s?.kind === kind ? null : s));

  const active = g.products.filter(isActive);
  const retired = g.products.filter((p) => !isActive(p));
  const isLow = (p: Product) => !!p.lowStock && p.quantity <= p.lowStock;
  const isExpired = (p: Product) => !!p.expiry && p.expiry < today();
  const attention = active.filter((p) => isLow(p) || isExpired(p)).length;
  const spend = spending(g);
  const present = CATEGORIES.filter((c) => active.some((p) => (p.category || 'Other') === c));
  const q = query.trim().toLowerCase();
  const shown = active
    .filter((p) => category === 'All' || (p.category || 'Other') === category)
    .filter((p) => !q || p.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name));
  const product = (id?: string) => g.products.find((p) => p.id === id);
  const current = sheet && 'id' in sheet ? product(sheet.id) : undefined;

  return (
    <section className="inventory">
      <div className="metrics">
        <article>
          <small>Spent this month</small>
          <h2>{money(spend.month)}</h2>
        </article>
        <article>
          <small>Spent in all</small>
          <h2>{money(spend.total)}</h2>
        </article>
        <article>
          <small>Items in stock</small>
          <h2>{active.length}</h2>
        </article>
        <article>
          <small>Need attention</small>
          <h2>{attention}</h2>
        </article>
      </div>

      <div className="inventory-bar">
        <div className="segmented" role="group" aria-label="Show">
          <button aria-pressed={tab === 'items'} onClick={() => setTab('items')}>
            Items
          </button>
          <button aria-pressed={tab === 'history'} onClick={() => setTab('history')}>
            History
          </button>
        </div>
        <button className="add-entry" onClick={() => setSheet({ kind: 'add' })}>
          <Plus size={18} aria-hidden="true" /> Add purchase
        </button>
      </div>

      {tab === 'items' && (
        <>
          <SearchInput className="list-search">
            <input
              type="search"
              aria-label="Search items"
              placeholder="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </SearchInput>
          {present.length > 1 && (
            <div className="chip-row" role="group" aria-label="Category">
              {['All', ...present].map((c) => (
                <button key={c} className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          {!shown.length && (
            <div className="list-empty">
              {active.length ? (
                <>
                  <strong>No items found{q ? ` for “${query.trim()}”` : ` in ${category}`}</strong>
                  Try a different name or category.
                </>
              ) : (
                <>
                  <strong>No items yet</strong>
                  Add what you buy (fertilizers, sprays, seeds, soil, pots, tools). The stock and the spending
                  are recorded together. Already have something at home? Add it as “Already had it”.
                  <div>
                    <button onClick={() => setSheet({ kind: 'add' })}>
                      <Plus size={16} aria-hidden="true" /> Add your first item
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          <div className="product-list">
            {shown.map((p) => (
              <article key={p.id} className="product-row item-row">
                <button
                  className="item-open"
                  onClick={() => setSheet({ kind: 'item', id: p.id })}
                  aria-label={`${p.name}, ${qty(p.quantity, p.unit)}. Open`}
                >
                  <span className="product-main">
                    <span className="item-name">{p.name}</span>
                    <span className="item-meta">
                      {p.category || 'Other'} · <strong>{qty(p.quantity, p.unit)}</strong>
                      {isDurable(p) ? '' : ' left'}
                      {p.expiry && !isExpired(p) ? ` · use by ${shortDate(p.expiry)}` : ''}
                    </span>
                    {(isLow(p) || isExpired(p)) && (
                      <span className="product-badges">
                        {isLow(p) && <span className="badge tone-caution">Running low</span>}
                        {isExpired(p) && (
                          <span className="badge tone-alert">Expired {shortDate(p.expiry!)}</span>
                        )}
                      </span>
                    )}
                  </span>
                  <ChevronRight size={18} className="item-chevron" aria-hidden="true" />
                </button>
                {!isDurable(p) && p.quantity > 0 && (
                  <button
                    className="btn-quiet item-quick"
                    onClick={() => setSheet({ kind: 'use', id: p.id })}
                    aria-label={`Use ${p.name}`}
                  >
                    <PackageMinus size={16} aria-hidden="true" /> Use
                  </button>
                )}
              </article>
            ))}
          </div>
          {retired.length > 0 && (
            <details className="more-fields retired-list">
              <summary>
                Broken, lost or thrown away <small>{retired.length}</small>
              </summary>
              <div className="product-list">
                {retired.map((p) => (
                  <article key={p.id} className="product-row item-row is-retired">
                    <button className="item-open" onClick={() => setSheet({ kind: 'item', id: p.id })}>
                      <span className="product-main">
                        <span className="item-name">{p.name}</span>
                        <span className="item-meta">
                          {RETIRED_LABEL[p.retiredReason || 'Discarded']} on {longDate(p.retiredOn!)}
                          {p.retiredNote ? ` · ${p.retiredNote}` : ''}
                        </span>
                      </span>
                      <ChevronRight size={18} className="item-chevron" aria-hidden="true" />
                    </button>
                  </article>
                ))}
              </div>
            </details>
          )}
        </>
      )}

      {tab === 'history' && <History garden={g} open={(entry) => setSheet({ kind: 'entry', entry })} />}

      <Dialog
        open={sheet?.kind === 'add'}
        title={
          sheet?.kind === 'add' && sheet.productId
            ? `Add more ${product(sheet.productId)?.name ?? ''}`
            : 'Add purchase'
        }
        onClose={closeIf('add')}
      >
        {sheet?.kind === 'add' && (
          <AddEntry
            key={sheet.productId || 'new'}
            garden={g}
            item={product(sheet.productId)}
            onCancel={close}
            onSave={(next) => {
              save(next);
              setTab('items');
              close();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet?.kind === 'item' && !!current}
        title={current?.name ?? 'Item'}
        onClose={closeIf('item')}
      >
        {sheet?.kind === 'item' && current && (
          <ItemSheet
            garden={g}
            item={current}
            go={(kind) =>
              setSheet(kind === 'add' ? { kind, productId: current.id } : { kind, id: current.id })
            }
            restore={() => {
              save(restoreItem(g, current.id));
              close();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet?.kind === 'use' && !!current}
        title={`Use ${current?.name ?? ''}`}
        onClose={closeIf('use')}
      >
        {sheet?.kind === 'use' && current && (
          <UseItem
            item={current}
            onCancel={close}
            onSave={(amount, unit, date, note) => {
              save(useItem(g, current.id, amount, unit, date, note));
              close();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet?.kind === 'retire' && !!current}
        title={`Mark ${current?.name ?? ''} broken or lost`}
        onClose={closeIf('retire')}
      >
        {sheet?.kind === 'retire' && current && (
          <RetireItem
            item={current}
            onCancel={close}
            onSave={(reason, date, note, count) => {
              save(retireItem(g, current.id, reason, date, note, count));
              close();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet?.kind === 'edit' && !!current}
        title={`Edit ${current?.name ?? ''}`}
        onClose={closeIf('edit')}
      >
        {sheet?.kind === 'edit' && current && (
          <EditProduct
            key={current.id}
            product={current}
            onCancel={close}
            onSave={(p) => {
              save(updateProduct(g, p));
              close();
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={sheet?.kind === 'delete' && !!current}
        title={`Delete ${current?.name ?? ''}?`}
        onClose={closeIf('delete')}
      >
        {sheet?.kind === 'delete' && current && (
          <>
            <div className="dialog-body">
              <p>
                <strong>{current.name}</strong>, its stock history and what you paid for it will be removed.
                This cannot be undone.
                {isDurable(current) &&
                  isActive(current) &&
                  ' If it broke or got lost, mark it broken instead.'}
              </p>
              <DeleteEffects garden={g} id={current.id} />
            </div>
            <div className="dialog-foot">
              <button type="button" className="btn-quiet" onClick={close}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  save(deleteProduct(g, current.id));
                  close();
                }}
              >
                <Trash2 size={16} aria-hidden="true" /> Delete item
              </button>
            </div>
          </>
        )}
      </Dialog>

      <Dialog open={sheet?.kind === 'entry'} title="Spending record" onClose={closeIf('entry')}>
        {sheet?.kind === 'entry' && (
          <EntrySheet
            garden={g}
            entry={sheet.entry}
            onCancel={close}
            onDelete={() => save(deleteExpense(g, sheet.entry.expenseId!))}
            done={close}
          />
        )}
      </Dialog>
    </section>
  );
}

/** Errors under a dialog form, and its Cancel / Save buttons. */
function useFormError() {
  const [error, setError] = useState('');
  const run = (fn: () => void) => {
    try {
      fn();
      setError('');
    } catch (err) {
      setError(errorText(err));
    }
  };
  const alert = error ? (
    <p role="alert" className="alert">
      {error}
    </p>
  ) : null;
  return { run, alert };
}

function Foot({ onCancel, children }: { onCancel: () => void; children: ReactNode }) {
  return (
    <div className="dialog-foot">
      <button type="button" className="btn-quiet" onClick={onCancel}>
        Cancel
      </button>
      {children}
    </div>
  );
}

const Label = ({ text, hint, children }: { text: string; hint?: string; children: ReactNode }) => (
  <label className="field">
    <span className="field-label">
      {text}
      {hint && <small>{hint}</small>}
    </span>
    {children}
  </label>
);

const MODES: { id: EntryMode; label: string; hint: string }[] = [
  { id: 'bought', label: 'Bought it', hint: 'Adds to your stock and records what you paid.' },
  { id: 'owned', label: 'Already had it', hint: 'Adds to your stock only. No spending is recorded.' },
  {
    id: 'expense',
    label: 'Other spending',
    hint: 'Money spent on something you don’t keep in stock, like a gardener’s visit or delivery.',
  },
];

/** One form for everything that comes in: a purchase, stock you already had, or other spending. */
function AddEntry({
  garden: g,
  item,
  onSave,
  onCancel,
}: {
  garden: Garden;
  item?: Product;
  onSave: (g: Garden) => void;
  onCancel: () => void;
}) {
  const { run, alert } = useFormError();
  const [mode, setMode] = useState<EntryMode>('bought');
  const [name, setName] = useState(item?.name ?? '');
  const [category, setCategory] = useState(item?.category || 'Fertilizers');
  const [unit, setUnit] = useState(item?.unit || 'kg');
  const match = item || (mode !== 'expense' ? matchItem(g, name) : undefined);
  const unitChoices = match ? compatibleUnits(match.unit) : UNITS;
  const plants = g.plants.filter((p) => !p.diedOn);
  const names = useMemo(
    () => [...new Set(g.products.filter(isActive).map((p) => p.name))].sort(),
    [g.products],
  );

  // Pieces suit tools and pots; switching to one of those picks it for you.
  const pickCategory = (c: string) => {
    setCategory(c);
    if (!match && isDurable({ category: c })) setUnit('pieces');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() =>
          onSave(
            recordEntry(g, {
              mode,
              productId: item?.id,
              name,
              category: match?.category || category,
              quantity: Number(f.get('quantity')),
              unit: unitChoices.includes(unit) ? unit : unitChoices[0],
              amount: optionalNumber(f, 'amount'),
              date: field(f, 'date') || today(),
              plantId: field(f, 'plant') || undefined,
              lowStock: optionalNumber(f, 'low'),
              expiry: field(f, 'expiry') || undefined,
            }),
          ),
        );
      }}
    >
      <div className="dialog-body stack">
        {!item && (
          <div>
            <div className="segmented segmented-3" role="group" aria-label="What is this?">
              {MODES.map((m) => (
                <button type="button" key={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="field-hint mode-hint">{MODES.find((m) => m.id === mode)!.hint}</p>
          </div>
        )}
        {!item && (
          <Label text={mode === 'expense' ? 'What was it for?' : 'Item'}>
            <input
              name="name"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              list={mode === 'expense' ? undefined : 'inventory-names'}
              placeholder={mode === 'expense' ? 'e.g. Gardener visit' : 'e.g. Vermicompost, Neem oil, Trowel'}
              autoComplete="off"
            />
            <datalist id="inventory-names">
              {names.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </Label>
        )}
        {match && (
          <p className="match-note">
            Adds to your <strong>{match.name}</strong>: {qty(match.quantity, match.unit)} in stock now.
          </p>
        )}
        {!match && (
          <div className="chip-row" role="group" aria-label="Category">
            <span className="field-label chip-row-label">Category</span>
            {CATEGORIES.map((c) => (
              <button
                type="button"
                key={c}
                className="chip"
                aria-pressed={category === c}
                onClick={() => pickCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="field-grid">
          {mode !== 'expense' && (
            <Label text={mode === 'bought' ? 'Quantity bought' : 'Quantity you have'}>
              <span className="qty-unit">
                <input
                  name="quantity"
                  type="number"
                  min="0.000001"
                  step="any"
                  inputMode="decimal"
                  required
                  defaultValue={isDurable({ category: match?.category || category }) ? 1 : undefined}
                />
                <select
                  aria-label="Unit"
                  value={unitChoices.includes(unit) ? unit : unitChoices[0]}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  {unitChoices.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </span>
            </Label>
          )}
          {mode !== 'owned' && (
            <Label text="Price paid (₹)" hint="total">
              <input name="amount" type="number" min="0" step="0.01" inputMode="decimal" required />
            </Label>
          )}
          <Label text={mode === 'owned' ? 'Since' : 'Date'}>
            <input name="date" type="date" max={today()} defaultValue={today()} required />
          </Label>
        </div>
        <details className="more-fields">
          <summary>
            More details <small>optional</small>
          </summary>
          <div className="field-grid more-grid">
            {mode !== 'owned' && plants.length > 0 && (
              <Label text="For plant">
                <select name="plant" defaultValue="">
                  <option value="">Whole garden</option>
                  {plants.map((p, i) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {plants.filter((x) => x.name === p.name).length > 1 ? ` (${i + 1})` : ''}
                    </option>
                  ))}
                </select>
              </Label>
            )}
            {mode !== 'expense' && (
              <>
                <Label text="Use by" hint="expiry">
                  <input name="expiry" type="date" defaultValue={match?.expiry} />
                </Label>
                {!isDurable({ category: match?.category || category }) && (
                  <Label text="Warn when below" hint={unitChoices.includes(unit) ? unit : match?.unit}>
                    <input
                      name="low"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      defaultValue={match?.lowStock || undefined}
                    />
                  </Label>
                )}
              </>
            )}
          </div>
        </details>
        {alert}
      </div>
      <Foot onCancel={onCancel}>
        <button>
          {mode === 'bought' ? 'Save purchase' : mode === 'owned' ? 'Add to stock' : 'Save spending'}
        </button>
      </Foot>
    </form>
  );
}

/** An item's stock, what you can do with it, and its own history. */
function ItemSheet({
  garden: g,
  item: p,
  go,
  restore,
}: {
  garden: Garden;
  item: Product;
  go: (kind: 'add' | 'use' | 'retire' | 'edit' | 'delete') => void;
  restore: () => void;
}) {
  const entries = history(g).filter((e) => e.productId === p.id);
  const spent = entries.reduce((s, e) => s + (e.amount || 0), 0);
  return (
    <div className="dialog-body stack item-sheet">
      <div className="item-summary">
        <div>
          <small>{isActive(p) ? 'In stock' : RETIRED_LABEL[p.retiredReason || 'Discarded']}</small>
          <strong>{isActive(p) ? qty(p.quantity, p.unit) : longDate(p.retiredOn!)}</strong>
        </div>
        <div>
          <small>Category</small>
          <strong>{p.category || 'Other'}</strong>
        </div>
        <div>
          <small>Spent on it</small>
          <strong>{money(spent)}</strong>
        </div>
      </div>
      {p.retiredNote && <p className="muted">{p.retiredNote}</p>}
      <div className="item-actions">
        {isActive(p) ? (
          <>
            {!isDurable(p) && (
              <button onClick={() => go('use')} disabled={p.quantity <= 0}>
                <PackageMinus size={17} aria-hidden="true" /> Use some
              </button>
            )}
            <button className={isDurable(p) ? '' : 'btn-quiet'} onClick={() => go('add')}>
              <ShoppingBag size={17} aria-hidden="true" /> Add more
            </button>
            {isDurable(p) && (
              <button className="btn-quiet" onClick={() => go('retire')}>
                <Wrench size={17} aria-hidden="true" /> Mark broken or lost
              </button>
            )}
          </>
        ) : (
          <button onClick={restore}>
            <RotateCcw size={17} aria-hidden="true" /> Restore to stock
          </button>
        )}
        <button className="btn-quiet" onClick={() => go('edit')}>
          <Pencil size={17} aria-hidden="true" /> Edit
        </button>
        <button className="btn-quiet danger-text" onClick={() => go('delete')}>
          <Trash2 size={17} aria-hidden="true" /> Delete
        </button>
      </div>
      {!isDurable(p) && isActive(p) && (
        <p className="field-hint">
          Feeding or spraying a plant? Log it as care from the plant or the Today page and the stock is taken
          off automatically.
        </p>
      )}
      <h3 className="sheet-subhead">History</h3>
      {entries.length ? (
        <ul className="ledger">
          {entries.map((e) => (
            <TimelineRow key={e.id} garden={g} entry={e} showName={false} />
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing recorded yet.</p>
      )}
    </div>
  );
}

function UseItem({
  item: p,
  onSave,
  onCancel,
}: {
  item: Product;
  onSave: (amount: number, unit: string, date: string, note: string) => void;
  onCancel: () => void;
}) {
  const { run, alert } = useFormError();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() => onSave(Number(f.get('quantity')), field(f, 'unit'), field(f, 'date'), field(f, 'note')));
      }}
    >
      <div className="dialog-body stack">
        <p className="match-note">
          <strong>{qty(p.quantity, p.unit)}</strong> left.
        </p>
        <div className="field-grid">
          <Label text="Amount used">
            <span className="qty-unit">
              <input
                name="quantity"
                type="number"
                min="0.000001"
                step="any"
                inputMode="decimal"
                required
                autoFocus
              />
              <select name="unit" aria-label="Unit" defaultValue={p.unit}>
                {compatibleUnits(p.unit).map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </span>
          </Label>
          <Label text="Date">
            <input name="date" type="date" max={today()} defaultValue={today()} required />
          </Label>
        </div>
        <Label text="What for" hint="optional">
          <input name="note" maxLength={300} placeholder="e.g. Potting mix for new beds, spilled" />
        </Label>
        <p className="field-hint">
          Used it on plants? Logging care (feed, spray, repot) with this item also takes it off the stock.
        </p>
        {alert}
      </div>
      <Foot onCancel={onCancel}>
        <button>
          <PackageMinus size={16} aria-hidden="true" /> Mark as used
        </button>
      </Foot>
    </form>
  );
}

function RetireItem({
  item: p,
  onSave,
  onCancel,
}: {
  item: Product;
  onSave: (reason: RetireReason, date: string, note: string, count?: number) => void;
  onCancel: () => void;
}) {
  const { run, alert } = useFormError();
  const [reason, setReason] = useState<RetireReason>('Broken');
  const many = p.quantity > 1;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() =>
          onSave(reason, field(f, 'date'), field(f, 'note'), many ? Number(f.get('count')) : undefined),
        );
      }}
    >
      <div className="dialog-body stack">
        <div className="segmented segmented-3" role="group" aria-label="What happened?">
          {RETIRE_REASONS.map((r) => (
            <button type="button" key={r} aria-pressed={reason === r} onClick={() => setReason(r)}>
              {RETIRED_LABEL[r]}
            </button>
          ))}
        </div>
        <div className="field-grid">
          {many && (
            <Label text="How many" hint={`of ${qty(p.quantity)}`}>
              <input
                name="count"
                type="number"
                min="1"
                max={p.quantity}
                step="1"
                inputMode="numeric"
                defaultValue={1}
                required
              />
            </Label>
          )}
          <Label text="When">
            <input name="date" type="date" max={today()} defaultValue={today()} required />
          </Label>
        </div>
        <Label text="Note" hint="optional">
          <input name="note" maxLength={300} placeholder="e.g. Blade snapped, left at the nursery" />
        </Label>
        <p className="field-hint">
          {many
            ? 'The rest stay in stock. When none are left, it moves to “Broken, lost or thrown away”, where you can restore it.'
            : 'It moves to “Broken, lost or thrown away” with its history kept. You can restore it later.'}
        </p>
        {alert}
      </div>
      <Foot onCancel={onCancel}>
        <button>
          <Wrench size={16} aria-hidden="true" /> Mark {RETIRED_LABEL[reason].toLowerCase()}
        </button>
      </Foot>
    </form>
  );
}

const VERB: Record<HistoryEntry['kind'], string> = {
  bought: 'Bought',
  owned: 'Already had',
  expense: 'Spent on',
  used: 'Used',
  care: 'Used',
  sowing: 'Sowed',
  correction: 'Stock corrected',
  broken: 'Broke',
  lost: 'Lost',
  discarded: 'Threw away',
  restored: 'Restored',
};
const FILTERS = [
  { id: 'all', label: 'All', kinds: null },
  { id: 'in', label: 'Bought', kinds: ['bought', 'owned', 'expense'] },
  { id: 'out', label: 'Used', kinds: ['used', 'care', 'sowing', 'correction'] },
  { id: 'gone', label: 'Broken & lost', kinds: ['broken', 'lost', 'discarded', 'restored'] },
] as const;

function TimelineRow({
  garden: g,
  entry: e,
  showName = true,
  onOpen,
}: {
  garden: Garden;
  entry: HistoryEntry;
  showName?: boolean;
  onOpen?: () => void;
}) {
  const plant = e.plantId ? g.plants.find((p) => p.id === e.plantId)?.name : undefined;
  const amountText = e.quantity ? qty(e.quantity, e.unit) : '';
  const body = (
    <>
      <span className={`dot kind-${e.kind}`} aria-hidden="true" />
      <span className="timeline-main">
        <span className="timeline-title">
          {VERB[e.kind]} {amountText}
          {showName && (
            <>
              {' '}
              {e.kind === 'expense' || !amountText ? '' : 'of '}
              <strong>{e.name}</strong>
            </>
          )}
        </span>
        <span className="timeline-meta">
          {longDate(e.date)}
          {plant ? ` · for ${plant}` : ''}
          {e.note ? ` · ${e.note}` : ''}
        </span>
      </span>
      {e.amount !== undefined && <span className="timeline-amount">{money(e.amount)}</span>}
    </>
  );
  return (
    <li>
      {onOpen ? (
        <button className="timeline-row" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="timeline-row">{body}</div>
      )}
    </li>
  );
}

/** Purchases, other spending and stock used, broken or lost, newest first. */
function History({ garden: g, open }: { garden: Garden; open: (e: HistoryEntry) => void }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const all = history(g);
  const kinds = FILTERS.find((f) => f.id === filter)!.kinds as readonly string[] | null;
  const shown = kinds ? all.filter((e) => kinds.includes(e.kind)) : all;
  const spend = spending(g);
  const top = spend.byCategory[0]?.amount || 1;
  return (
    <>
      {spend.byCategory.length > 0 && (
        <article className="spend-card">
          <h3>Where the money went</h3>
          <ul className="spend-bars">
            {spend.byCategory.map((c) => (
              <li key={c.label}>
                <span>{c.label}</span>
                <span className="bar" aria-hidden="true">
                  <span style={{ width: `${Math.max(4, (100 * c.amount) / top)}%` }} />
                </span>
                <strong>{money(c.amount)}</strong>
              </li>
            ))}
          </ul>
        </article>
      )}
      <div className="chip-row" role="group" aria-label="Show">
        {FILTERS.map((f) => (
          <button key={f.id} className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </button>
        ))}
      </div>
      {!shown.length ? (
        <p className="list-empty">
          <strong>Nothing here yet</strong>
          Purchases, spending, and stock that is used, broken or lost all show up here.
        </p>
      ) : (
        <ul className="ledger card">
          {shown.map((e) => (
            <TimelineRow key={e.id} garden={g} entry={e} onOpen={e.expenseId ? () => open(e) : undefined} />
          ))}
        </ul>
      )}
    </>
  );
}

/** A spending record from History: what it was, and a way to remove a mistake. */
function EntrySheet({
  garden: g,
  entry: e,
  onCancel,
  onDelete,
  done,
}: {
  garden: Garden;
  entry: HistoryEntry;
  onCancel: () => void;
  onDelete: () => void;
  done: () => void;
}) {
  const { run, alert } = useFormError();
  const plant = e.plantId ? g.plants.find((p) => p.id === e.plantId)?.name : undefined;
  return (
    <>
      <div className="dialog-body stack">
        <div className="item-summary">
          <div>
            <small>{e.kind === 'bought' ? 'Bought' : 'Spent on'}</small>
            <strong>{e.name}</strong>
          </div>
          <div>
            <small>Paid</small>
            <strong>{money(e.amount || 0)}</strong>
          </div>
          <div>
            <small>Date</small>
            <strong>{longDate(e.date)}</strong>
          </div>
        </div>
        <p className="muted">
          {e.category}
          {e.quantity ? ` · ${qty(e.quantity, e.unit)}` : ''}
          {plant ? ` · for ${plant}` : ''}
        </p>
        <p className="field-hint">
          {e.kind === 'bought'
            ? 'Deleting this purchase also takes its quantity back off the stock.'
            : 'Deleting removes this spending from your totals.'}
        </p>
        {alert}
      </div>
      <Foot onCancel={onCancel}>
        <button
          type="button"
          className="btn-danger"
          onClick={() =>
            run(() => {
              onDelete();
              done();
            })
          }
        >
          <Receipt size={16} aria-hidden="true" /> Delete record
        </button>
      </Foot>
    </>
  );
}

/** Details of an item, for the edit dialog. Changing the stock records a correction. */
function EditProduct({
  product,
  onSave,
  onCancel,
}: {
  product: Product;
  onSave: (p: Product) => void;
  onCancel: () => void;
}) {
  const { run, alert } = useFormError();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        run(() =>
          onSave({
            ...product,
            name: field(f, 'name'),
            category: field(f, 'category'),
            unit: field(f, 'unit'),
            quantity: Number(f.get('quantity')),
            lowStock: Number(f.get('low') || 0),
            expiry: field(f, 'expiry') || undefined,
          }),
        );
      }}
    >
      <div className="dialog-body">
        <div className="field-grid">
          <Label text="Name">
            <input name="name" required maxLength={120} defaultValue={product.name} />
          </Label>
          <Label text="Category">
            <select name="category" defaultValue={product.category || 'Other'}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Label>
          <Label text="In stock">
            <input
              name="quantity"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              defaultValue={+product.quantity.toFixed(4)}
              required
            />
          </Label>
          <Label text="Unit">
            <select name="unit" defaultValue={product.unit}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Label>
          <Label text="Warn when below">
            <input
              name="low"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              defaultValue={product.lowStock ?? 0}
            />
          </Label>
          <Label text="Use by" hint="optional">
            <input name="expiry" type="date" defaultValue={product.expiry} />
          </Label>
        </div>
        <p className="field-hint" style={{ marginTop: 14 }}>
          Changing the stock figure is saved in History as a correction. It does not add spending.
        </p>
        {alert}
      </div>
      <Foot onCancel={onCancel}>
        <button>Save changes</button>
      </Foot>
    </form>
  );
}

function DeleteEffects({ garden, id }: { garden: Garden; id: string }) {
  const u = productUsage(garden, id);
  const n = (k: number, one: string) => `${k} ${one}${k === 1 ? '' : 's'}`;
  const lines = [
    u.purchases &&
      `${n(u.purchases, 'purchase')} (${money(u.spent)}) will be removed from your spending totals.`,
    u.care &&
      `${n(u.care, 'care record')} ${u.care === 1 ? 'stays' : 'stay'} in the journal, with the item name kept in the note.`,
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
