import type { Garden, CareRule, Plant } from './model';
import { plantGuidance } from './guidance.ts';
export const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export type Task = {
  id: string;
  plantId: string;
  activity: string;
  due: string;
  reason: string;
  status: 'overdue' | 'today' | 'upcoming' | 'skipped';
  productId?: string;
};
export function validateRule(g: Garden, r: CareRule) {
  if (
    !g.plants.some((p) => p.id === r.plantId && !p.diedOn) ||
    !['Water', 'Fertilize', 'Prune', 'Spray', 'Repot'].includes(r.activity) ||
    !Number.isInteger(r.intervalDays) ||
    r.intervalDays < 1 ||
    r.intervalDays > 365 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(r.startOn) ||
    !Number.isFinite(Date.parse(r.startOn)) ||
    (r.activity === 'Fertilize' && !r.productId) ||
    (r.productId && !g.products.some((p) => p.id === r.productId))
  )
    throw Error('Invalid care rule');
}
/**
 * Add one reminder per chosen plant with the same activity, product, interval and first date.
 * Plants that already have a matching reminder are left alone; returns how many were added.
 */
export function addRules(
  g: Garden,
  plantIds: string[],
  rule: Omit<CareRule, 'id' | 'plantId'>,
  makeId: () => string = () => crypto.randomUUID(),
): { garden: Garden; added: number; skipped: number } {
  if (!plantIds.length) throw Error('Choose at least one plant');
  const existing = g.careRules || [];
  const fresh: CareRule[] = [];
  let skipped = 0;
  for (const plantId of new Set(plantIds)) {
    const r: CareRule = { ...rule, id: makeId(), plantId };
    validateRule(g, r);
    if (
      existing.some((x) => x.plantId === plantId && x.activity === r.activity && x.productId === r.productId)
    )
      skipped++;
    else fresh.push(r);
  }
  if (!fresh.length)
    throw Error(
      plantIds.length === 1
        ? 'This plant already has this reminder'
        : 'All chosen plants already have this reminder',
    );
  return { garden: { ...g, careRules: [...existing, ...fresh] }, added: fresh.length, skipped };
}
export function inspection(p: Plant, date: string) {
  const month = Number(date.slice(5, 7));
  const season =
    month >= 3 && month <= 6 ? 'hot-season' : month >= 7 && month <= 9 ? 'monsoon' : 'cool-season';
  const species = p.species.toLowerCase();
  const fruiting = ['Flowering', 'Fruiting'].includes(p.stage);
  return [
    season === 'hot-season'
      ? 'Check pot moisture and heat stress; water only if needed.'
      : season === 'monsoon'
        ? 'Check drainage and avoid watering saturated soil.'
        : 'Check moisture before watering; drying may be slower.',
    fruiting
      ? 'Inspect flowers and fruit; avoid unnecessary pruning or unverified sprays.'
      : 'Inspect new growth, pests and leaf condition.',
    /lemon|lime|citrus/.test(species)
      ? 'Citrus: inspect leaf colour and drainage before considering nutrients.'
      : /guava|pomegranate/.test(species)
        ? 'Inspect new shoots and fruit for pest damage.'
        : /star fruit|carambola/.test(species)
          ? 'Inspect moisture consistency and leaf stress.'
          : 'Confirm species-specific needs before treatment.',
  ].join(' ');
}
const TOPIC: Record<string, string> = {
  Water: 'water',
  Fertilize: 'feed',
  Spray: 'pest',
  Prune: 'prune',
  Repot: 'pot',
};
/** The plant's own guidance line that matters most for this activity. */
function focusTip(g: Garden, p: Plant, activity: string, date: string) {
  const tips = plantGuidance(g, p, date).tips;
  return (
    (tips.find((t) => t.topic === TOPIC[activity]) || tips.find((t) => t.topic === 'season') || tips[0])
      ?.text ?? ''
  );
}
export function tasks(g: Garden, date: string, horizon = 30): Task[] {
  const result: Task[] = [];
  for (const r of g.careRules || []) {
    const p = g.plants.find((p) => p.id === r.plantId && !p.diedOn);
    if (!p) continue;
    const last = g.care
      .filter(
        (c) =>
          c.plantId === p.id &&
          c.activity === r.activity &&
          (!r.productId || c.productId === r.productId) &&
          c.date <= date,
      )
      .map((c) => c.date)
      .sort()
      .at(-1);
    let due = last ? addDays(last, r.intervalDays) : r.startOn;
    if (due < r.startOn) due = r.startOn;
    let id = r.id + ':' + due;
    while ((g.careSkips || []).includes(id)) {
      due = addDays(due, r.intervalDays);
      id = r.id + ':' + due;
    }
    if (due > addDays(date, horizon)) continue;
    const product = g.products.find((p) => p.id === r.productId);
    const latestFeed = g.care
      .filter((c) => c.plantId === p.id && c.activity === 'Fertilize' && c.date <= date)
      .map((c) => c.date)
      .sort()
      .at(-1);
    const warning =
      r.activity === 'Fertilize'
        ? latestFeed
          ? ' Last fertilizer of any kind: ' +
            latestFeed +
            '. Check overlapping nutrients and label interval.'
          : ' No recorded fertilizer history; confirm prior applications.'
        : '';
    result.push({
      id,
      plantId: p.id,
      activity: r.activity,
      due,
      productId: r.productId,
      status: due < date ? 'overdue' : due === date ? 'today' : 'upcoming',
      reason:
        (last ? 'Last matching care: ' + last : 'No matching care recorded') +
        '. Configured review interval: ' +
        r.intervalDays +
        ' days. ' +
        focusTip(g, p, r.activity, date) +
        warning +
        (r.productId && (!product || product.quantity <= 0 || (product.expiry && product.expiry < date))
          ? ' Product unavailable or expired.'
          : ''),
    });
  }
  return result.sort((a, b) => a.due.localeCompare(b.due));
}
