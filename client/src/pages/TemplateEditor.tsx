import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Template, Cell, Parameter, QueryCell, FormCell, Connection } from '../types';
import { randomUUID } from '../utils';

const EMPTY: Omit<Template, 'id' | 'createdAt' | 'updatedAt'> = {
  name: '', description: '', tags: [], parameters: [], cells: [],
};

export default function TemplateEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = id === 'new';
  const [form, setForm] = useState(EMPTY);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getConnections().then(setConnections).catch(console.error);
    if (!isNew) {
      api.getTemplate(id!).then(t => {
        const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = t;
        setForm(rest);
      }).catch(e => setError((e as Error).message));
    }
  }, [id, isNew]);

  function setField<K extends keyof typeof form>(k: K, v: typeof form[K]) {
    setForm(f => ({ ...f, [k]: v }));
  }

  // Parameters
  function addParam() {
    setField('parameters', [...form.parameters, { name: '', type: 'string', defaultValue: '' }]);
  }
  function updateParam(i: number, p: Partial<Parameter>) {
    setField('parameters', form.parameters.map((x, j) => j === i ? { ...x, ...p } : x));
  }
  function removeParam(i: number) {
    setField('parameters', form.parameters.filter((_, j) => j !== i));
  }

  // Cells
  function nextStepId(cells: Cell[]) {
    const existing = new Set(cells.map(c => c.stepId));
    let n = cells.length + 1;
    while (existing.has(`Step${n}`)) n++;
    return `Step${n}`;
  }
  function isStepIdDuplicate(stepId: string, excludeIndex: number) {
    return form.cells.some((c, i) => i !== excludeIndex && c.stepId === stepId);
  }
  function addQueryCell() {
    const cells = form.cells;
    const cell: QueryCell = {
      id: randomUUID(), type: 'query', label: 'New Query', stepId: nextStepId(cells),
      dbType: 'mssql', connectionName: connections[0]?.name ?? '', sql: '',
    };
    setField('cells', [...cells, cell]);
  }
  function addFormCell() {
    const cells = form.cells;
    const cell: FormCell = { id: randomUUID(), type: 'form', label: 'New Form', stepId: nextStepId(cells), fields: [] };
    setField('cells', [...cells, cell]);
  }
  function updateCell(i: number, patch: Partial<Cell>) {
    setField('cells', form.cells.map((c, j) => j === i ? { ...c, ...patch } as Cell : c));
  }
  function removeCell(i: number) {
    setField('cells', form.cells.filter((_, j) => j !== i));
  }
  function moveCell(i: number, dir: -1 | 1) {
    const cells = [...form.cells];
    const j = i + dir;
    if (j < 0 || j >= cells.length) return;
    [cells[i], cells[j]] = [cells[j], cells[i]];
    setField('cells', cells);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const tags = typeof form.tags === 'string'
        ? (form.tags as string).split(',').map(s => s.trim()).filter(Boolean)
        : form.tags;
      const data = { ...form, tags };
      if (isNew) {
        const t = await api.createTemplate(data);
        navigate(`/notebook/${t.id}`);
      } else {
        await api.updateTemplate(id!, data);
        navigate(`/notebook/${id}`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteTemplate() {
    if (!confirm(`Delete "${form.name}"? This cannot be undone.`)) return;
    try {
      await api.deleteTemplate(id!);
      navigate('/');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (error) return <div className="error-page">{error}</div>;

  return (
    <div className="editor">
      <div className="editor-header">
        <button onClick={() => navigate('/')}>← Back</button>
        <h1>{isNew ? 'New Template' : 'Edit Template'}</h1>
        {!isNew && <button className="delete-btn" onClick={deleteTemplate}>Delete</button>}
        <button onClick={save} disabled={saving || !form.name}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>

      <section className="editor-section">
        <h3>Details</h3>
        <label>Name
          <input value={form.name} onChange={e => setField('name', e.target.value)} required />
        </label>
        <label>Description
          <input value={form.description} onChange={e => setField('description', e.target.value)} />
        </label>
        <label>Tags (comma-separated)
          <input
            value={Array.isArray(form.tags) ? form.tags.join(', ') : form.tags}
            onChange={e => setField('tags', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
          />
        </label>
      </section>

      <section className="editor-section">
        <div className="section-header">
          <h3>Parameters</h3>
          <button onClick={addParam}>+ Add</button>
        </div>
        {form.parameters.map((p, i) => (
          <div key={i} className="param-row">
            <input placeholder="name" value={p.name} onChange={e => updateParam(i, { name: e.target.value })} />
            <select value={p.type} onChange={e => updateParam(i, { type: e.target.value as Parameter['type'] })}>
              <option value="string">string</option>
              <option value="number">number</option>
              <option value="boolean">boolean</option>
              <option value="date">date</option>
            </select>
            <input placeholder="default" value={p.defaultValue ?? ''} onChange={e => updateParam(i, { defaultValue: e.target.value })} />
            <button onClick={() => removeParam(i)}>✕</button>
          </div>
        ))}
      </section>

      <section className="editor-section">
        <div className="section-header">
          <h3>Cells</h3>
          <button onClick={addQueryCell}>+ Query Cell</button>
          <button onClick={addFormCell}>+ Form Cell</button>
        </div>
        {form.cells.map((cell, i) => (
          <div key={cell.id} className="cell-editor">
            <div className="cell-editor-header">
              <input
                className="cell-label-input"
                value={cell.label}
                onChange={e => updateCell(i, { label: e.target.value })}
              />
              <div className="cell-stepid-wrap">
                <input
                  className={`cell-stepid-input${isStepIdDuplicate(cell.stepId, i) ? ' input-error' : ''}`}
                  value={cell.stepId}
                  title={isStepIdDuplicate(cell.stepId, i) ? 'Step ID already in use' : 'Step ID — use in {{steps.ID.field}}'}
                  onChange={e => {
                  const val = e.target.value.replace(/\s/g, '');
                  if (!isStepIdDuplicate(val, i)) updateCell(i, { stepId: val });
                }}
              />
                <span className="stepid-hint">{'{{steps.' + cell.stepId + '.…}}'}</span>
              </div>
              <span className="cell-type-badge">{cell.type}</span>
              <button onClick={() => moveCell(i, -1)} disabled={i === 0}>↑</button>
              <button onClick={() => moveCell(i, 1)} disabled={i === form.cells.length - 1}>↓</button>
              <button onClick={() => removeCell(i)}>✕</button>
            </div>

            {cell.type === 'query' && (
              <div className="cell-editor-body">
                <div className="row">
                  <label>DB Type
                    <select value={cell.dbType} onChange={e => {
                      const dbType = e.target.value as 'mssql' | 'mongodb';
                      const firstMatch = connections.find(c => c.type === dbType)?.name ?? '';
                      updateCell(i, { dbType, connectionName: firstMatch });
                    }}>
                      <option value="mssql">MSSQL</option>
                      <option value="mongodb">MongoDB</option>
                    </select>
                  </label>
                  <label>Connection
                    <select value={cell.connectionName} onChange={e => updateCell(i, { connectionName: e.target.value })}>
                      {connections.filter(c => c.type === cell.dbType).map(c => (
                        <option key={c.name} value={c.name}>{c.name}</option>
                      ))}
                      {connections.filter(c => c.type === cell.dbType).length === 0 && (
                        <option value="">No connections configured</option>
                      )}
                    </select>
                  </label>
                </div>
                {cell.dbType === 'mssql' && (
                  <label>SQL (use {'{{param}}'} for parameters)
                    <textarea rows={4} value={cell.sql ?? ''} onChange={e => updateCell(i, { sql: e.target.value })} />
                  </label>
                )}
                {cell.dbType === 'mongodb' && (
                  <>
                    <div className="row">
                      <label>Collection
                        <input value={cell.collection ?? ''} onChange={e => updateCell(i, { collection: e.target.value })} />
                      </label>
                      <label>Database name
                        <input value={cell.dbName ?? ''} onChange={e => updateCell(i, { dbName: e.target.value })} />
                      </label>
                      <label>Operation
                        <select value={cell.operation ?? 'find'} onChange={e => updateCell(i, { operation: e.target.value as QueryCell['operation'] })}>
                          <option value="find">find</option>
                          <option value="updateMany">updateMany</option>
                          <option value="deleteMany">deleteMany</option>
                        </select>
                      </label>
                    </div>
                    <label>Filter (JSON — use double quotes, e.g. {"{"}"field": "value"{"}"}  )
                      <textarea rows={2} value={cell.filter ?? '{}'} placeholder='{"field": "value"}' onChange={e => updateCell(i, { filter: e.target.value })} />
                    </label>
                    {cell.operation !== 'find' && cell.operation !== 'deleteMany' && (
                      <label>Update (JSON)
                        <textarea rows={2} value={cell.update ?? ''} onChange={e => updateCell(i, { update: e.target.value })} />
                      </label>
                    )}
                  </>
                )}
              </div>
            )}

            {cell.type === 'form' && (
              <div className="cell-editor-body">
                <div className="section-header">
                  <span>Fields</span>
                  <button onClick={() => updateCell(i, {
                    fields: [...cell.fields, { name: '', label: '', type: 'text' }]
                  })}>+ Field</button>
                </div>
                {cell.fields.map((f, fi) => (
                  <div key={fi} className="param-row">
                    <input placeholder="name" value={f.name} onChange={e => {
                      const fields = cell.fields.map((x, j) => j === fi ? { ...x, name: e.target.value } : x);
                      updateCell(i, { fields });
                    }} />
                    <input placeholder="label" value={f.label} onChange={e => {
                      const fields = cell.fields.map((x, j) => j === fi ? { ...x, label: e.target.value } : x);
                      updateCell(i, { fields });
                    }} />
                    <select value={f.type} onChange={e => {
                      const fields = cell.fields.map((x, j) => j === fi ? { ...x, type: e.target.value } : x);
                      updateCell(i, { fields });
                    }}>
                      <option value="text">text</option>
                      <option value="number">number</option>
                      <option value="date">date</option>
                    </select>
                    <button onClick={() => updateCell(i, { fields: cell.fields.filter((_, j) => j !== fi) })}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
