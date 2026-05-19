import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Template, Connection } from '../types';
import QueryCellView from '../components/QueryCellView';
import FormCellView from '../components/FormCellView';

export default function NotebookPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [template, setTemplate] = useState<Template | null>(null);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [paramValues, setParamValues] = useState<Record<string, string>>({});
  // cellId → last result from that cell
  const [cellResults, setCellResults] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([api.getTemplate(id), api.getConnections()])
      .then(([t, conns]) => {
        setTemplate(t);
        setConnections(conns);
        setParamValues(Object.fromEntries(t.parameters.map(p => [p.name, p.defaultValue ?? ''])));
      })
      .catch(e => setError((e as Error).message));
  }, [id]);

  if (error) return <div className="error-page">{error}</div>;
  if (!template) return <div className="loading">Loading…</div>;

  // Build a stepId→result map for cells that have run, in order
  function priorResults(currentIndex: number): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < currentIndex; i++) {
      const c = template!.cells[i];
      if (cellResults[c.stepId] !== undefined) out[c.stepId] = cellResults[c.stepId];
    }
    return out;
  }

  return (
    <div className="notebook">
      <div className="notebook-header">
        <button className="back-btn" onClick={() => navigate('/')}>← Back</button>
        <div>
          <h1>{template.name}</h1>
          {template.description && <p className="desc">{template.description}</p>}
          <div className="tags">{template.tags.map(t => <span key={t} className="tag">{t}</span>)}</div>
        </div>
        <button onClick={() => navigate(`/editor/${template.id}`)}>Edit Template</button>
      </div>

      {template.parameters.length > 0 && (
        <div className="param-bar">
          <h3>Parameters</h3>
          <div className="param-fields">
            {template.parameters.map(p => (
              <div key={p.name} className="param-field">
                <label>{p.name}</label>
                <input
                  type={p.type === 'number' ? 'number' : p.type === 'date' ? 'date' : 'text'}
                  value={paramValues[p.name] ?? ''}
                  onChange={e => setParamValues(v => ({ ...v, [p.name]: e.target.value }))}
                  placeholder={p.defaultValue}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="cells">
        {template.cells.map((cell, i) => (
          cell.type === 'query'
            ? <QueryCellView
                key={cell.id}
                cell={cell}
                paramValues={paramValues}
                priorResults={priorResults(i)}
                connections={connections}
                onResult={r => setCellResults(prev => ({ ...prev, [cell.stepId]: r }))}
              />
            : <FormCellView
                key={cell.id}
                cell={cell}
                priorResults={priorResults(i)}
                onSubmit={vals => setCellResults(prev => ({ ...prev, [cell.stepId]: vals }))}
              />
        ))}
      </div>
    </div>
  );
}
