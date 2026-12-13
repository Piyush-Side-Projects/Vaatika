import { createContext, useContext, useId, useState } from 'react';
import type { Units } from '../model';
import { lengthInputs, parseLength, type Base } from '../units';

/** The length units chosen in Settings. */
export const UnitsContext = createContext<Units>('metric');
export const useUnits = () => useContext(UnitsContext);

/**
 * A length input that follows the units setting: one number in cm or m, or feet and
 * inches side by side. The value is always reported in `base`, and a value that was not
 * edited is passed back unchanged, so opening and saving a form never rounds it.
 * With `name`, a hidden input carries the value for FormData-based forms.
 */
export function LengthField({
  label,
  base,
  name,
  defaultValue,
  onChange,
  required,
  optional,
  plainLabel,
}: {
  label: string;
  base: Base;
  name?: string;
  defaultValue?: number;
  onChange?: (value: number | undefined) => void;
  required?: boolean;
  optional?: boolean;
  /** Label text without the field-label span, for the simpler forms. */
  plainLabel?: boolean;
}) {
  const units = useUnits();
  const id = useId();
  const [text, setText] = useState(() => lengthInputs(defaultValue, base, units));
  const [value, setValue] = useState<number | undefined>(defaultValue);
  const [bad, setBad] = useState(false);

  const update = (next: typeof text) => {
    setText(next);
    try {
      const v = parseLength(next, base, units);
      setValue(v);
      setBad(false);
      onChange?.(v);
    } catch {
      setBad(true);
      onChange?.(NaN);
    }
  };
  const caption = (
    <>
      {label}
      {units === 'metric' ? ` (${base})` : ''}
      {optional && (
        <>
          {' '}
          <small>optional</small>
        </>
      )}
    </>
  );
  const hidden = name && <input type="hidden" name={name} value={bad ? 'invalid' : (value ?? '')} />;

  if (units === 'metric')
    return (
      <label className="field">
        {plainLabel ? caption : <span className="field-label">{caption}</span>}
        <input
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          required={required}
          value={text.main}
          onChange={(e) => update({ ...text, main: e.target.value })}
        />
        {hidden}
      </label>
    );

  return (
    <div className="field" role="group" aria-labelledby={id}>
      {plainLabel ? (
        <span id={id}>{caption}</span>
      ) : (
        <span className="field-label" id={id}>
          {caption}
        </span>
      )}
      <div className="length-pair">
        <span className="unit-input">
          <input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            aria-label={`${label}, feet`}
            required={required && !text.inches}
            value={text.ft}
            onChange={(e) => update({ ...text, ft: e.target.value })}
          />
          <span aria-hidden="true">ft</span>
        </span>
        <span className="unit-input">
          <input
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            aria-label={`${label}, inches`}
            required={required && !text.ft}
            value={text.inches}
            onChange={(e) => update({ ...text, inches: e.target.value })}
          />
          <span aria-hidden="true">in</span>
        </span>
      </div>
      {hidden}
    </div>
  );
}
