import { useState } from 'react';
import type { FormCell as FormCellType } from '../types';

interface Props {
  cell: FormCellType;
  onSubmit: (values: Record<string, string>) => void;
}

export default function FormCellView({ cell, onSubmit }: Props) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(cell.fields.map(f => [f.name, '']))
  );
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit(values);
    setSubmitted(true);
  }

  return (
    <div className="cell cell-form">
      <div className="cell-header">
        <span className="cell-label">{cell.label}</span>
        <span className="cell-type">form</span>
      </div>
      <form onSubmit={handleSubmit}>
        {cell.fields.map(f => (
          <div key={f.name} className="form-field">
            <label>{f.label}</label>
            <input
              type={f.type}
              value={values[f.name]}
              onChange={e => setValues(v => ({ ...v, [f.name]: e.target.value }))}
              required
            />
          </div>
        ))}
        <button type="submit" disabled={submitted}>
          {submitted ? '✓ Submitted' : 'Submit'}
        </button>
      </form>
    </div>
  );
}
