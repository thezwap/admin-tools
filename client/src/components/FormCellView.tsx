import { useState } from 'react';
import type { FormCell as FormCellType } from '../types';

interface Props {
  cell: FormCellType;
  priorResults?: Record<string, unknown>;
  onSubmit: (values: Record<string, string>) => void;
}

function getPath(obj: unknown, path: string, fallback: string): string {
  const val = path.split('.').reduce<unknown>((cur, key) => {
    if (cur == null) return undefined;
    return (cur as Record<string, unknown>)[key];
  }, obj);
  return val == null ? fallback : String(val);
}

function resolveDefault(value: string, steps: Record<string, unknown>): string {
  return value.replace(/\{\{steps\.([\w\s.]+)\}\}/g, (match, key: string) => {
    const rest = key.trim();
    const label = Object.keys(steps).find(l => rest === l || rest.startsWith(l + '.'));
    if (!label) return match;
    const subPath = rest.slice(label.length).replace(/^\./, '');
    return subPath ? getPath(steps[label], subPath, match) : JSON.stringify(steps[label]);
  });
}

export default function FormCellView({ cell, priorResults = {}, onSubmit }: Props) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(cell.fields.map(f => [f.name, '']))
  );
  const [submitted, setSubmitted] = useState(false);

  const availableSteps = Object.keys(priorResults);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit(values);
    setSubmitted(true);
  }

  return (
    <div className="cell cell-form">
      <div className="cell-header">
        <span className="cell-label">{cell.label}</span>
        <span className="cell-stepid-badge">{cell.stepId}</span>
        <span className="cell-type">form</span>
      </div>

      {availableSteps.length > 0 && (
        <div className="steps-hint">
          Prior steps: {availableSteps.map(l => (
            <code key={l}>{'{{steps.' + l + '.…}}'}</code>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {cell.fields.map(f => {
          const placeholder = resolveDefault(f.name, priorResults);
          return (
            <div key={f.name} className="form-field">
              <label>{f.label}</label>
              <input
                type={f.type}
                value={values[f.name]}
                placeholder={placeholder || undefined}
                onChange={e => setValues(v => ({ ...v, [f.name]: e.target.value }))}
                required
              />
            </div>
          );
        })}
        <button type="submit" disabled={submitted}>
          {submitted ? '✓ Submitted' : 'Submit'}
        </button>
      </form>
    </div>
  );
}
