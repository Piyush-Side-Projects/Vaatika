// Length units. Every length is stored in metric (cm for pots and plant size, m for
// spots and positions), so switching between metric and imperial never changes data.
import type { Units } from './model.ts';

export const CM_PER_INCH = 2.54;
const INCHES_PER_FOOT = 12;
/** The base unit a value is stored in. */
export type Base = 'cm' | 'm';

const toCm = (value: number, base: Base) => (base === 'm' ? value * 100 : value);
const fromCm = (cm: number, base: Base) => (base === 'm' ? cm / 100 : cm);
const trim = (n: number, digits: number) => String(Number(n.toFixed(digits)));

/** Split a length into whole feet and inches (to 0.1 in), carrying 12 in into a foot. */
export function toFeetInches(cm: number): { ft: number; inches: number } {
  const total = Math.round((cm / CM_PER_INCH) * 10) / 10;
  const ft = Math.floor(total / INCHES_PER_FOOT + 1e-9);
  return { ft, inches: Math.round((total - ft * INCHES_PER_FOOT) * 10) / 10 };
}

export const fromFeetInches = (ft: number, inches: number) => (ft * INCHES_PER_FOOT + inches) * CM_PER_INCH;

/** A length for display, e.g. "45 cm", "2.5 m", "5 ft 3 in" or "8 in". */
export function formatLength(value: number, base: Base, units: Units = 'metric'): string {
  if (units === 'metric') return `${trim(value, base === 'm' ? 2 : 1)} ${base}`;
  const { ft, inches } = toFeetInches(toCm(value, base));
  if (!ft) return `${trim(inches, 1)} in`;
  return inches ? `${ft} ft ${trim(inches, 1)} in` : `${ft} ft`;
}

/** The unit label for a single-number field, e.g. "cm", or "ft + in" in imperial. */
export const unitLabel = (base: Base, units: Units = 'metric') => (units === 'metric' ? base : 'ft + in');

/** Text values for the inputs of a length field, from a stored value. */
export function lengthInputs(value: number | undefined, base: Base, units: Units) {
  if (value === undefined || !Number.isFinite(value)) return { main: '', ft: '', inches: '' };
  if (units === 'metric') return { main: trim(value, 4), ft: '', inches: '' };
  const { ft, inches } = toFeetInches(toCm(value, base));
  return { main: '', ft: ft ? String(ft) : '', inches: ft && !inches ? '0' : trim(inches, 1) };
}

/**
 * Parse what was typed into a length field back to the stored unit. Blank gives
 * undefined; anything that is not a non-negative number throws.
 */
export function parseLength(
  text: { main?: string; ft?: string; inches?: string },
  base: Base,
  units: Units,
): number | undefined {
  const num = (s = '') => {
    const t = s.trim();
    if (!t) return undefined;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) throw Error('Enter a length of zero or more');
    return n;
  };
  if (units === 'metric') return num(text.main);
  const ft = num(text.ft);
  const inches = num(text.inches);
  if (ft === undefined && inches === undefined) return undefined;
  return fromCm(fromFeetInches(ft ?? 0, inches ?? 0), base);
}

/** Snap grid for the layout planner, in metres: 25 cm, or 1 ft in imperial. */
export const gridStep = (units: Units = 'metric') => (units === 'metric' ? 0.25 : 0.3048);
